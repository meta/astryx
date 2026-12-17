// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reducedMotion.stylex.ts
 * @input StyleX constant definitions
 * @output reducedMotionFadeConsts (the Reduced Motion cross-fade's duration
 *   and easing) for StyleX transitions, reducedMotionKeys (its media key,
 *   which a transition spells literally), and reducedMotionTransform
 *   (the parts that drop a transform's duration, and a press scale's amount,
 *   to zero under a theme that reduces motion for everyone)
 * @position The CSS side of the Reduced Motion policy (reducedMotion.ts):
 *   values a transition takes under its Reduce Motion media key
 *
 * Constants, not theme variables: no theme lengthens the fade
 * (design:reduced-motion DR4). They equal `timing.reducedMotionCrossFadeMs`
 * and `timing.curves.move`, which reducedMotion.test.ts checks.
 *
 * SYNC: When modified, update /packages/core/src/motion/uikit/timing.ts and
 * /packages/core/src/motion/reducedMotion.test.ts.
 */

import * as stylex from '@stylexjs/stylex';

export const reducedMotionFadeConsts = stylex.defineConsts({
  /** The cross-fade under Reduce Motion, on every pointer. */
  duration: '200ms',
  /** Core Animation's easeInOut. */
  easing: 'cubic-bezier(0.42, 0, 0.58, 1)',
});

/**
 * The Reduce Motion media key, spelled once: under Reduce Motion every
 * pointer fades (DR2, DR3). A component spells the key literally rather than
 * as a computed key: StyleX puts a constant key in a later priority layer
 * than the literal media key, where it would outrank the element's state
 * styles. utils/touchPresentation.test.ts holds a near-miss spelling of it
 * in core to it exactly.
 */
export const reducedMotionKeys = stylex.defineConsts({
  reduce: '@media (prefers-reduced-motion: reduce)',
});

/**
 * A transform's duration (a turn, a slide, a thumb's travel) under a theme
 * that reduces motion for everyone. Theme writes `--_astryx-reduced-motion: 1`
 * where it writes the reduced-motion mark, so a transition multiplies its
 * duration by `factor` and the transform lands at once there. A slide whose
 * end a script waits for (`transitionend`, a close hold) adds `settle`, so it
 * still ends, after 0.01s. The person's Reduce Motion setting stays a literal
 * media key at each transition.
 */
export const reducedMotionTransform = stylex.defineConsts({
  factor: '(1 - var(--_astryx-reduced-motion, 0))',
  settle: '0.01s * var(--_astryx-reduced-motion, 0)',
  /**
   * A press scale: 0.98, or the factor an open layer writes in
   * `--_astryx-press-scale`. Under a theme that reduces motion for everyone
   * the amount drops to none, so a press does not scale there.
   */
  pressScale:
    'scale(calc(1 - (1 - var(--_astryx-press-scale, 0.98)) * (1 - var(--_astryx-reduced-motion, 0))))',
});
