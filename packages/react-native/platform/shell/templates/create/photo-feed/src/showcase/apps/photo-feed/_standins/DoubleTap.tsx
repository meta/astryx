// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Double-tap to like — HAND-BUILT STAND-INS for a double-tap gesture (G22: React Native's Pressable has no
 * `onDoubleClick`; the library offers no `useDoubleTap`) and the heart burst.
 *
 * - `useDoubleTap(onDoubleTap)`: a press handler that fires on the second tap within `DOUBLE_TAP_WINDOW_MS` and the
 *   library's touch slop of the first, with the tap point. A single tap does nothing (the photo has no tap action, as
 *   in first-party photo feeds), so nothing waits on the window.
 * - `HeartBurst`: a large filled heart that pops at the tap point and fades. Under Reduce Motion it does not scale or
 *   move; it shows at full size and goes after the same hold. Decorative (the like itself is announced by the Like
 *   button's state).
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {useMotion} from '@astryxdesign/react-native';
import {likeColor} from '../tokens';
import {Glyph} from './Glyph';

/** UIKit's and Android's double-tap timeout is about 300 ms; no Astryx token carries it (gap ledger). */
export const DOUBLE_TAP_WINDOW_MS = 300;
/** The pop's overshoot (Penner's back easing); no Astryx spring token (gap ledger, shared with the shell). */
const POP_OVERSHOOT = 2;

export interface TapPoint {
  x: number;
  y: number;
}

export function useDoubleTap(
  onDoubleTap: (point: TapPoint) => void,
  now: () => number = Date.now,
): (event: GestureResponderEvent) => void {
  const a = useAstryx();
  const last = useRef<{at: number; x: number; y: number} | null>(null);
  const slop = a.tokens.space.s4;
  return useCallback(
    (event: GestureResponderEvent) => {
      const x = event.nativeEvent?.locationX ?? 0;
      const y = event.nativeEvent?.locationY ?? 0;
      const at = now();
      const previous = last.current;
      if (
        previous &&
        at - previous.at <= DOUBLE_TAP_WINDOW_MS &&
        Math.hypot(x - previous.x, y - previous.y) <= slop * 2
      ) {
        last.current = null;
        onDoubleTap({x, y});
        return;
      }
      last.current = {at, x, y};
    },
    [onDoubleTap, now, slop],
  );
}

export interface Burst extends TapPoint {
  id: number;
}

/** The burst's heart side: a large glyph, a fifth of a typical phone's media width. */
export function burstSize(a: ReturnType<typeof useAstryx>): number {
  return a.tokens.space.s12 * 2;
}

function OneBurst({
  burst,
  onDone,
}: {
  burst: Burst;
  onDone: (id: number) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const motion = useMotion();
  const size = burstSize(a);
  const [scale] = useState(() => new Animated.Value(motion.reduced ? 1 : 0));
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const hold = a.tokens.motion.slow;
    const fade = a.tokens.motion.medium;
    const animation = motion.reduced
      ? Animated.sequence([
          Animated.delay(hold + fade),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      : Animated.sequence([
          Animated.timing(scale, {
            toValue: 1,
            duration: fade,
            easing: Easing.out(Easing.back(POP_OVERSHOOT)),
            useNativeDriver: true,
          }),
          Animated.delay(hold),
          Animated.parallel([
            Animated.timing(opacity, {
              toValue: 0,
              duration: fade,
              easing: motion.easing,
              useNativeDriver: true,
            }),
            Animated.timing(scale, {
              toValue: 0.6,
              duration: fade,
              easing: motion.easing,
              useNativeDriver: true,
            }),
          ]),
        ]);
    animation.start(() => onDone(burst.id));
    return () => animation.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per burst
  }, []);
  return (
    <Animated.View
      testID="photo-heart-burst"
      style={[
        styles.burst,
        {
          left: burst.x - size / 2,
          top: burst.y - size / 2,
          opacity,
          transform: [{scale}],
        },
      ]}>
      <Glyph icon="photo:heartFill" size={size} color={likeColor(a)} />
    </Animated.View>
  );
}

export function HeartBurst({
  bursts,
  onDone,
}: {
  bursts: readonly Burst[];
  onDone: (id: number) => void;
}): React.JSX.Element {
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {bursts.map(burst => (
        <OneBurst key={burst.id} burst={burst} onDone={onDone} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({burst: {position: 'absolute'}});
