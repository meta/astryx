// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useSpring(name)`: one of the motion springs (springs.ts) as the current theme tunes it (ThemeDefinition `springs`,
 * else the library's preset), converted for `Animated.spring` and the platform's spring views, with its perceptual
 * duration and settle time in ms and the Reduce Motion flag (a spring that moves something becomes immediate, or the
 * caller's cross-fade, under Reduce Motion: the library's policy, as in `useMotion`). LIBRARY ADDITION.
 */
import {useMemo} from 'react';
import {useAstryxContextValue} from './internal/state';
import {
  ASTRYX_SPRINGS,
  springConfig,
  springPhysics,
  springSettleTime,
  springTimingCurve,
  type AstryxSpring,
  type AstryxSpringName,
  type SpringConfig,
  type SpringConfigOptions,
} from './springs';
import {useAstryx} from './useAstryx';

export interface SpringMotion {
  readonly name: AstryxSpringName;
  /** The (duration, bounce) pair in effect (the theme's, else the preset). */
  readonly spring: AstryxSpring;
  /** Stiffness, damping and mass: what the platform's spring views take. */
  readonly physics: {
    readonly stiffness: number;
    readonly damping: number;
    readonly mass: number;
  };
  /**
   * `Animated.spring`'s config; `velocity` in units per second (PanResponder's px/ms × 1000); `rest` in the value's units
   * (`SPRING_REST_UNITLESS` for a progress, a scale or a step).
   */
  config(options?: SpringConfigOptions): SpringConfig;
  /** The same spring as a timed curve from rest (a motion that starts at rest and must end in a fixed number of frames). */
  readonly curve: {
    readonly duration: number;
    readonly easing: (t: number) => number;
  };
  /** Perceptual duration (ms): when the motion looks done. Callbacks that let the person go on fire here. */
  readonly duration: number;
  /** Settle time (ms) from rest: when the spring rests. */
  readonly settle: number;
  /** Reduce Motion is on: move at once (or cross-fade) instead of springing. */
  readonly reduced: boolean;
}

/** A spring by name, resolved against a theme's retuned presets (no React: for module-level defaults and tests). */
export function resolveSpring(
  name: AstryxSpringName,
  themeSprings?: Readonly<Partial<Record<AstryxSpringName, AstryxSpring>>>,
): AstryxSpring {
  return themeSprings?.[name] ?? ASTRYX_SPRINGS[name];
}

/** The spring motion for a resolved pair (pure; `useSpring` memoizes it per theme and setting). */
export function springMotion(
  name: AstryxSpringName,
  spring: AstryxSpring,
  reduced: boolean,
): SpringMotion {
  const physics = springPhysics(spring);
  const timed = springTimingCurve(spring);
  const duration = spring.duration * 1000;
  return {
    name,
    spring,
    physics,
    config: options => springConfig(spring, options),
    curve: {duration: timed.duration, easing: timed.easing},
    duration,
    settle: springSettleTime(spring) * 1000,
    reduced,
  };
}

export function useSpring(name: AstryxSpringName): SpringMotion {
  const themeSprings = useAstryxContextValue().inputs.theme.springs;
  const {isReduceMotion} = useAstryx();
  const spring = resolveSpring(name, themeSprings);
  return useMemo(
    () => springMotion(name, spring, isReduceMotion),
    [name, spring, isReduceMotion],
  );
}

/**
 * Calls `callback` when a spring started now is logically complete (its perceptual duration), or at once under Reduce
 * Motion; the spring itself keeps running to rest. Returns a cancel (call it when the motion is stopped or replaced).
 */
export function whenLogicallyComplete(
  motion: Pick<SpringMotion, 'duration' | 'reduced'>,
  callback: () => void,
): () => void {
  if (motion.reduced) {
    callback();
    return () => undefined;
  }
  const timer = setTimeout(callback, motion.duration);
  return () => clearTimeout(timer);
}
