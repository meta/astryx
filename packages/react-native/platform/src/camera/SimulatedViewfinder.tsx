// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The simulated camera's viewfinder: procedural scenery drawn from a seed (the same seed always draws the same
 * scene), scaled by the zoom and drifting slowly (still under Reduce Motion, when paused, or when dimmed for a denied
 * permission). It stands in wherever the native camera view is absent (the iOS Simulator, an emulator, Jest, an app
 * without this package) or when `simulation.isEnabled` asks for it. An app that wants its own art passes
 * `simulation.render`; the library's camera showcase passes its PlaceholderArt that way.
 *
 * No theme: the colours come from the seed (a hue family and three bands), so this file imports nothing from the
 * library (the platform draws for itself).
 */
import React from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
} from 'react-native';

export interface SimulatedViewfinderProps {
  /** The scene: the same seed always draws the same scenery. */
  seed: string;
  /** Display zoom (0.5 … 10). */
  zoom?: number;
  isMirrored?: boolean;
  isDimmed?: boolean;
  isPaused?: boolean;
  /** Custom scenery for `seed` (default: this file's procedural bands). */
  render?: (scene: SimulatedScene) => React.ReactNode;
}

export const SIMULATED_DRIFT_MS = 7000;

/** What a seed draws: a hue (degrees), three band colours and the shapes' positions (fractions of the frame). */
export interface SimulatedScene {
  readonly seed: string;
  readonly hue: number;
  readonly colors: readonly [string, string, string];
  readonly shapes: readonly {
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly isRound: boolean;
  }[];
}

export function simulatedScale(zoom: number): number {
  const z = Math.min(10, Math.max(0.5, Number.isFinite(zoom) ? zoom : 1));
  return Math.min(8, 1.15 + (z - 0.5) * 0.85);
}

/* eslint-disable no-bitwise -- a seeded generator is bit arithmetic by nature */
/** A small deterministic generator (mulberry32) over the seed's hash. */
function generator(seed: string): () => number {
  let hash = 2166136261;
  for (const char of seed) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */

/** The scene a seed draws (pure). */
export function simulatedSceneFor(seed: string): SimulatedScene {
  const next = generator(seed);
  const hue = Math.floor(next() * 360);
  const hsl = (shift: number, saturation: number, lightness: number) =>
    `hsl(${(hue + shift + 360) % 360}, ${saturation}%, ${lightness}%)`;
  const colors: [string, string, string] = [
    hsl(0, 45, 22),
    hsl(25, 50, 38),
    hsl(-30, 40, 55),
  ];
  const shapes = Array.from({length: 3 + Math.floor(next() * 3)}, () => ({
    x: next(),
    y: 0.2 + next() * 0.6,
    size: 0.12 + next() * 0.22,
    isRound: next() < 0.5,
  }));
  return {seed, hue, colors, shapes};
}

function DefaultScenery({scene}: {scene: SimulatedScene}): React.JSX.Element {
  const [first, second, third] = scene.colors;
  return (
    <View style={[StyleSheet.absoluteFill, {backgroundColor: first}]}>
      <View style={[styles.band, styles.bandHigh, {backgroundColor: second}]} />
      <View style={[styles.band, styles.bandLow, {backgroundColor: third}]} />
      {scene.shapes.map((shape, index) => (
        <View
          key={index}
          style={[
            styles.shape,
            shape.isRound ? styles.round : styles.square,
            {
              left: `${shape.x * 100}%`,
              top: `${shape.y * 100}%`,
              width: `${shape.size * 100}%`,
              backgroundColor: index % 2 === 0 ? third : first,
            },
          ]}
        />
      ))}
    </View>
  );
}

function useReduceMotion(): boolean {
  const [reduce, setReduce] = React.useState(false);
  React.useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => {
        if (live) {
          setReduce(value);
        }
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduce,
    );
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return reduce;
}

export function SimulatedViewfinder({
  seed,
  zoom = 1,
  isMirrored = false,
  isDimmed = false,
  isPaused = false,
  render,
}: SimulatedViewfinderProps): React.JSX.Element {
  const [drift] = React.useState(() => new Animated.Value(0));
  const isReduceMotion = useReduceMotion();
  const isStill = isReduceMotion || isPaused || isDimmed;
  const scene = React.useMemo(() => simulatedSceneFor(seed), [seed]);

  React.useEffect(() => {
    if (isStill) {
      drift.stopAnimation();
      drift.setValue(0);
      return;
    }
    const half = SIMULATED_DRIFT_MS / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: half,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: half,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift, isStill]);

  const travel = 12;
  const translateX = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [-travel, travel],
  });
  const translateY = drift.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, -travel / 2, 0],
  });
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.frame]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="camera-simulated-viewfinder">
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              {translateX},
              {translateY},
              {scale: simulatedScale(zoom)},
              {scaleX: isMirrored ? -1 : 1},
            ],
          },
        ]}>
        {render ? render(scene) : <DefaultScenery scene={scene} />}
      </Animated.View>
      {isDimmed ? (
        <View
          style={[StyleSheet.absoluteFill, styles.dim]}
          testID="camera-simulated-dim"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {backgroundColor: '#000000'},
  band: {
    position: 'absolute',
    left: '-10%',
    right: '-10%',
    height: '28%',
    transform: [{rotate: '-6deg'}],
  },
  bandHigh: {top: '30%'},
  bandLow: {top: '62%'},
  shape: {position: 'absolute', aspectRatio: 1, opacity: 0.85},
  round: {borderRadius: 999},
  square: {borderRadius: 6},
  dim: {backgroundColor: 'rgba(0, 0, 0, 0.6)'},
});
