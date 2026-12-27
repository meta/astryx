// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Motion springs in Apple's (duration, bounce) form (LIBRARY ADDITION; core's motion tokens are timings only). Every
 * Apple framework takes the same two numbers (SwiftUI `Spring(duration:bounce:)`, UIKit
 * `animate(springDuration:bounce:)`, Core Animation `CASpringAnimation(perceptualDuration:bounce:)`); the library
 * converts them once, here, into React Native's stiffness / damping / mass for `Animated.spring` and for the platform's
 * spring-driven views (the drag-and-snap view, the swipe row), so a drawn sheet and a native one move on the same curve.
 *
 *   duration  the perceptual duration in seconds: when the motion looks done (the spring rests later, `springSettleTime`)
 *   bounce    0 no overshoot (critically damped); up to 1 more bounce; below 0 flatter (overdamped)
 *
 * With mass 1: ω = 2π / duration, stiffness = ω², damping = 2ζω, where the damping ratio ζ = 1 − bounce (bounce ≥ 0)
 * or 1 / (1 + bounce) (bounce < 0). A theme may retune any preset (ThemeDefinition `springs`; `useSpring` reads it).
 * Pure: no React, no theme reads.
 */

/** A spring as Apple's frameworks take it. */
export interface AstryxSpring {
  /** Perceptual duration in seconds (> 0). */
  readonly duration: number;
  /** −1 < bounce < 1; 0 is no overshoot. */
  readonly bounce: number;
}

export type AstryxSpringName = 'smooth' | 'snappy' | 'bouncy' | 'quick';

/** A theme's retuned presets (ThemeDefinition `springs`): any subset; the rest keep the library's. */
export type ThemeSprings = Readonly<
  Partial<Record<AstryxSpringName, AstryxSpring>>
>;

/**
 * The presets. `smooth`, `snappy` and `bouncy` are SwiftUI's (`.smooth`, `.snappy`, `.bouncy`); `quick` is the library's
 * short spring for small travel (a row's swipe settle, a toast's swipe-back, the floating header's pill).
 * - smooth: sheets settling and presenting, anything that moves a panel (UIKit's sheet: no overshoot)
 * - snappy: a control that lands with a hint of life
 * - bouncy: playful, opt-in only (never library chrome by default)
 * - quick: short travel, no overshoot
 */
export const ASTRYX_SPRINGS: Readonly<Record<AstryxSpringName, AstryxSpring>> =
  Object.freeze({
    smooth: Object.freeze({duration: 0.5, bounce: 0}),
    snappy: Object.freeze({duration: 0.5, bounce: 0.15}),
    bouncy: Object.freeze({duration: 0.5, bounce: 0.3}),
    quick: Object.freeze({duration: 0.3, bounce: 0}),
  });

/** React Native's rest thresholds for a spring on points (dp, dp/s): it settles within half a point. */
export const SPRING_REST_POINTS = 0.5;
/**
 * The rest thresholds for a unitless value (a 0…1 progress, a scale, a stack step): React Native ends a spring once both
 * its distance and its speed are under the thresholds, so a points-sized threshold would end a scale spring at ~97 % and
 * jump the rest of the way.
 */
export const SPRING_REST_UNITLESS = 0.001;

/** The damping ratio for a bounce (Apple's: 1 − bounce, or 1 / (1 + bounce) below 0). */
export function dampingRatioOf(bounce: number): number {
  const b = Math.min(0.99, Math.max(-0.99, bounce));
  return b >= 0 ? 1 - b : 1 / (1 + b);
}

/** Stiffness, damping and mass (1) for a spring: the triple `Animated.spring` and the platform's spring views take. */
export function springPhysics(spring: AstryxSpring): {
  stiffness: number;
  damping: number;
  mass: number;
} {
  const omega = (2 * Math.PI) / Math.max(0.01, spring.duration);
  return {
    stiffness: omega * omega,
    damping: 2 * dampingRatioOf(spring.bounce) * omega,
    mass: 1,
  };
}

export interface SpringConfig {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
  /** Initial velocity in units per second (a gesture's release speed: PanResponder's px/ms × 1000). */
  readonly velocity: number;
  readonly overshootClamping: boolean;
  readonly restDisplacementThreshold: number;
  readonly restSpeedThreshold: number;
}

export interface SpringConfigOptions {
  /** Initial velocity in the value's units per second. */
  readonly velocity?: number;
  /** The spring never passes its target (it lands on it instead). */
  readonly overshootClamping?: boolean;
  /**
   * The rest thresholds, in the value's own units (distance) and units per second (speed): `SPRING_REST_POINTS` (0.5,
   * the default) for points, `SPRING_REST_UNITLESS` (0.001) for a progress, a scale or a step.
   */
  readonly rest?: number;
}

/**
 * `Animated.spring`'s config for a spring. `velocity` is the motion's speed at the start in units per **second**
 * (React Native integrates its spring in seconds; PanResponder's `vx`/`vy` are px/ms, so pass them × 1000): a drag that
 * ends in a fling continues at the finger's speed instead of starting from rest.
 */
export function springConfig(
  spring: AstryxSpring,
  options: SpringConfigOptions = {},
): SpringConfig {
  const rest = options.rest ?? SPRING_REST_POINTS;
  return {
    ...springPhysics(spring),
    velocity: options.velocity ?? 0,
    overshootClamping: options.overshootClamping ?? false,
    restDisplacementThreshold: rest,
    restSpeedThreshold: rest,
  };
}

/**
 * The time (s) the spring takes to rest after a start from rest: its envelope falls below 0.1 % of the travel. Longer than
 * the perceptual `duration`: callbacks that let the person go on fire at `duration` (`useSpring`'s
 * `whenLogicallyComplete`), cleanup waits for rest.
 */
export function springSettleTime(spring: AstryxSpring): number {
  const omega = (2 * Math.PI) / Math.max(0.01, spring.duration);
  const zeta = dampingRatioOf(spring.bounce);
  if (zeta >= 1) {
    // Critically damped (ζ = 1): (1 + ωt)e^(−ωt) < 10⁻³ from ωt ≈ 9.23. Overdamped: the slow root decides.
    if (zeta === 1) {
      return 9.23 / omega;
    }
    const slow = omega * (zeta - Math.sqrt(zeta * zeta - 1));
    return Math.log(1000) / slow;
  }
  return Math.log(1000 / Math.sqrt(1 - zeta * zeta)) / (zeta * omega);
}

/**
 * The same spring as a timed curve from rest (no initial velocity): the step response normalised to end at 1, over its
 * settle time (ms). For a motion that starts at rest and must end in a fixed number of frames (a sheet presenting).
 * An overdamped spring (bounce < 0) is drawn as critically damped.
 */
export function springTimingCurve(spring: AstryxSpring): {
  duration: number;
  easing: (t: number) => number;
} {
  const omega = (2 * Math.PI) / Math.max(0.01, spring.duration);
  const zeta = Math.min(1, Math.max(0.01, dampingRatioOf(spring.bounce)));
  const settle = springSettleTime({
    duration: spring.duration,
    bounce: Math.max(0, spring.bounce),
  });
  const step = (time: number): number => {
    if (zeta >= 1) {
      return 1 - (1 + omega * time) * Math.exp(-omega * time);
    }
    const damped = omega * Math.sqrt(1 - zeta * zeta);
    return (
      1 -
      Math.exp(-zeta * omega * time) *
        (Math.cos(damped * time) +
          ((zeta * omega) / damped) * Math.sin(damped * time))
    );
  };
  const end = step(settle);
  return {
    duration: settle * 1000,
    easing: (t: number) => (t >= 1 ? 1 : step(t * settle) / end),
  };
}

/**
 * A velocity as UIKit's and Core Animation's springs take it: a fraction of the travel per second
 * (`initialSpringVelocity`, `CASpringAnimation.initialVelocity`). 0 when there is no travel.
 */
export function relativeVelocity(
  velocity: number,
  from: number,
  to: number,
): number {
  const distance = to - from;
  return distance === 0 ? 0 : velocity / distance;
}

/** UIKit's response / damping-ratio form (`UISpringTimingParameters`, SwiftUI `spring(response:dampingFraction:)`) as a spring. */
export function springFromResponseForm({
  response,
  dampingRatio,
}: {
  response: number;
  dampingRatio: number;
}): AstryxSpring {
  return {
    duration: response,
    bounce: dampingRatio > 1 ? 1 / dampingRatio - 1 : 1 - dampingRatio,
  };
}
