// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Transitions as data: how `animate` moves a root, resolved once from the theme (its springs in Apple's (duration,
 * bounce) form, its motion durations and its standard easing) with the Reduce Motion decision already taken. A
 * transition holds no value and no callback, so the same one can drive several values, or later describe a native
 * gesture view's settle.
 *
 * Reduce Motion (on by the system setting) is honoured by default: a spring or a timing lands on its target in one
 * native step (`jump`). `reduceMotion: 'crossfade'` keeps a short linear timing for a value that only drives opacity or
 * colour; `'ignore'` keeps the motion as it is (motion that is the content). A decay (a fling's momentum, which
 * continues the finger) is never reduced.
 */
import React from 'react';
import {Easing} from 'react-native';
import {springConfig} from '../../theme/springs';
import type {AstryxSpring, AstryxSpringName} from '../../theme/springs';
import {resolveSpring} from '../../theme/useSpring';
import {useAstryxContextValue} from '../../theme/internal/state';
import {useAstryx} from '../../theme/useAstryx';

/** What Reduce Motion does to a transition: land at once (default), cross-fade, or nothing. */
export type MotionReduce = 'reduce' | 'crossfade' | 'ignore';

/** A spring as React Native's native driver runs it (from a theme spring). */
export interface MotionSpringTransition {
  readonly type: 'spring';
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
  /** Units per second at the start (a gesture's release speed). */
  readonly velocity: number;
  readonly overshootClamping: boolean;
  readonly restDisplacementThreshold: number;
  readonly restSpeedThreshold: number;
}

/** A timed curve. */
export interface MotionTimingTransition {
  readonly type: 'timing';
  /** Milliseconds. */
  readonly duration: number;
  readonly easing: (t: number) => number;
  /** The easing as a cubic bezier's four numbers (x1, y1, x2, y2), for a native view that runs the curve itself. */
  readonly bezier: readonly [number, number, number, number];
}

/** Momentum from a velocity, slowing by `deceleration` per millisecond. */
export interface MotionDecayTransition {
  readonly type: 'decay';
  readonly velocity: number;
  readonly deceleration: number;
}

/** Land on the target in one native step (Reduce Motion). */
export interface MotionJumpTransition {
  readonly type: 'jump';
}

export type MotionTransition =
  | MotionSpringTransition
  | MotionTimingTransition
  | MotionDecayTransition
  | MotionJumpTransition;

/** A theme duration by token name (core `--duration-*`), or milliseconds. */
export type MotionDuration = 'fast' | 'medium' | 'slow' | 'exit' | number;

/** A theme easing by token name (core `--ease-standard`), or a cubic bezier's four numbers. */
export type MotionEasing =
  'standard' | 'linear' | readonly [number, number, number, number];

export interface MotionSpringOptions {
  /** Units per second at the start (PanResponder's px/ms × 1000; a native gesture's release velocity as it is). */
  readonly velocity?: number;
  /** Land on the target at the first crossing instead of overshooting. */
  readonly overshootClamping?: boolean;
  /** Rest thresholds in the value's units: 0.5 for points (default), 0.001 for a progress, a scale or a step. */
  readonly rest?: number;
  readonly reduceMotion?: MotionReduce;
}

export interface MotionTimingOptions {
  readonly easing?: MotionEasing;
  readonly reduceMotion?: MotionReduce;
}

export interface MotionDecayOptions {
  /** Units per second at the start. */
  readonly velocity: number;
  /** Per millisecond, in (0, 1); default 0.998 (a scroll view's normal rate). */
  readonly deceleration?: number;
}

/** The theme's transitions, with Reduce Motion decided. */
export interface MotionTransitions {
  /** A theme spring by name (as the theme tunes it), or a (duration, bounce) pair. */
  spring(
    spring: AstryxSpringName | AstryxSpring,
    options?: MotionSpringOptions,
  ): MotionTransition;
  /** A timed curve over a theme duration (or milliseconds) on the theme's standard easing (or another). */
  timing(
    duration: MotionDuration,
    options?: MotionTimingOptions,
  ): MotionTransition;
  /** Momentum from a velocity (never reduced). */
  decay(options: MotionDecayOptions): MotionTransition;
  /** Reduce Motion is on. */
  readonly reduced: boolean;
}

/** The motion inputs `resolveMotionTransitions` reads (from the theme and the system). */
export interface MotionTransitionInputs {
  readonly springs?: Readonly<Partial<Record<AstryxSpringName, AstryxSpring>>>;
  readonly durations: {
    readonly fast: number;
    readonly medium: number;
    readonly slow: number;
    readonly exit: number;
  };
  readonly easeStandard: readonly [number, number, number, number];
  readonly reduced: boolean;
}

const JUMP: MotionJumpTransition = Object.freeze({type: 'jump'});

/** The transitions for [inputs] (pure: `useMotionTransitions` memoizes it per theme and setting). */
export function resolveMotionTransitions(
  inputs: MotionTransitionInputs,
): MotionTransitions {
  const {durations, reduced} = inputs;
  const bezier = (points: readonly [number, number, number, number]) =>
    Easing.bezier(points[0], points[1], points[2], points[3]);
  const standard = bezier(inputs.easeStandard);
  const LINEAR = [0, 0, 1, 1] as const;
  const crossfade: MotionTimingTransition = Object.freeze({
    type: 'timing',
    duration: durations.fast,
    easing: Easing.linear,
    bezier: LINEAR,
  });
  const reduce = (
    motion: MotionTransition,
    option: MotionReduce | undefined,
  ): MotionTransition => {
    if (!reduced || option === 'ignore') {
      return motion;
    }
    return option === 'crossfade' ? crossfade : JUMP;
  };
  return {
    reduced,
    spring: (spring, options = {}) => {
      const resolved =
        typeof spring === 'string'
          ? resolveSpring(spring, inputs.springs)
          : spring;
      const configOptions: {
        velocity?: number;
        overshootClamping?: boolean;
        rest?: number;
      } = {};
      if (options.velocity !== undefined) {
        configOptions.velocity = options.velocity;
      }
      if (options.overshootClamping !== undefined) {
        configOptions.overshootClamping = options.overshootClamping;
      }
      if (options.rest !== undefined) {
        configOptions.rest = options.rest;
      }
      return reduce(
        {type: 'spring', ...springConfig(resolved, configOptions)},
        options.reduceMotion,
      );
    },
    timing: (duration, options = {}) => {
      const easing = options.easing ?? 'standard';
      return reduce(
        {
          type: 'timing',
          duration:
            typeof duration === 'number' ? duration : durations[duration],
          easing:
            easing === 'standard'
              ? standard
              : easing === 'linear'
                ? Easing.linear
                : bezier(easing),
          bezier:
            easing === 'standard'
              ? inputs.easeStandard
              : easing === 'linear'
                ? LINEAR
                : easing,
        },
        options.reduceMotion,
      );
    },
    decay: options => ({
      type: 'decay',
      velocity: options.velocity,
      deceleration: options.deceleration ?? 0.998,
    }),
  };
}

/** The current theme's transitions, with the system's Reduce Motion setting decided. */
export function useMotionTransitions(): MotionTransitions {
  const springs = useAstryxContextValue().inputs.theme.springs;
  const {tokens, isReduceMotion} = useAstryx();
  const {fast, medium, slow, exit, easeStandard} = tokens.motion;
  const [x1, y1, x2, y2] = easeStandard;
  return React.useMemo(
    () =>
      resolveMotionTransitions({
        ...(springs ? {springs} : {}),
        durations: {fast, medium, slow, exit},
        easeStandard: [x1, y1, x2, y2],
        reduced: isReduceMotion,
      }),
    [springs, fast, medium, slow, exit, x1, y1, x2, y2, isReduceMotion],
  );
}
