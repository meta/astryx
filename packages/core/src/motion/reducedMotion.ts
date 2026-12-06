// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reducedMotion.ts
 * @input The Reduced Motion preference or a theme's reducedMotion: 'always'
 *   mark (reducesMotion), the motion tables
 * @output reducedMotionFade (the fade the animator would play, for motion it
 *   does not drive), playReducedMotionDip, and the query a transition spells
 * @position The one Reduced Motion policy (design:reduced-motion) for code
 *   beside the animator: a raw Web Animations fade, a CSS transition
 *
 * Under Reduce Motion nothing moves, scales or springs. On every pointer
 * (DR2, DR3), a change becomes an opacity-only cross-fade of
 * `timing.reducedMotionCrossFadeMs` (200 ms) on `timing.curves.move`. No
 * theme value or call site lengthens the fade (DR4). The animator follows the
 * same policy on its own (animator.ts).
 *
 * In StyleX, a transition spells the key literally and takes its values from
 * reducedMotion.stylex.ts. A constant used as a computed key compiles to a
 * later priority layer than the literal media key, which would outrank the
 * element's state styles, so the key stays literal:
 *
 * ```
 * transitionProperty: {
 *   default: 'opacity, translate',
 *   '@media (prefers-reduced-motion: reduce)': 'opacity',
 * },
 * transitionDuration: {
 *   default: '300ms',
 *   '@media (prefers-reduced-motion: reduce)': reducedMotionFadeConsts.duration,
 * },
 * ```
 *
 * utils/touchPresentation.test.ts requires such a key that names a pointer,
 * the touch callout or a compact size, or that is a few characters off
 * `reducedMotionKeys.reduce`, to equal it exactly.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/motion/reducedMotion.stylex.ts
 * - /packages/core/src/motion/reducedMotion.test.ts
 * - /packages/core/src/motion/animator.ts (its Reduced Motion path)
 */

import {resolveMotion} from './resolveMotion';
import {reducesMotion} from '../privateAttributes/reducedMotion.stylex';
import {
  reducedMotionCrossFade,
  registerReducedMotionCrossFade,
} from './uikit/timing';

/** Reduce Motion: an opacity-only cross-fade, on every pointer. */
export const REDUCE_MOTION_SETTING_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * The fade to play under Reduce Motion: `duration` in milliseconds, and
 * `easing` as a CSS timing function.
 */
export interface ReducedMotionFade {
  readonly duration: number;
  readonly easing: string;
}

/**
 * The Reduced Motion fade for a change to `element` now, for motion the
 * animator does not drive (two titles cross-fading with Web Animations):
 * null when motion is not reduced (play the normal motion), else an
 * opacity-only fade of 200 ms on Core Animation's easeInOut, on every
 * pointer; the length is fixed. `touchRelease` is accepted from callers that
 * name a touch drag's release; every change fades the same way.
 */
export function reducedMotionFade(
  element?: Element | null,

  _options: {
    /** The change starts from the release of a touch drag. */
    touchRelease?: boolean;
  } = {},
): ReducedMotionFade | null {
  if (!reducesMotion(element)) {
    return null;
  }
  if (element != null) {
    registerReducedMotionCrossFade();
  }
  const curve =
    element != null
      ? resolveMotion(element, reducedMotionCrossFade.curve)
      : reducedMotionCrossFade.curve;
  return {
    duration: reducedMotionCrossFade.durationMs,
    easing: `cubic-bezier(${curve.join(', ')})`,
  };
}

/** A running Reduced Motion dip. */
export interface ReducedMotionDip {
  /** Stops the dip. A change that has not landed yet never lands. */
  cancel(): void;
}

/**
 * Plays `fade` on `element` as a dip, and runs `land` at its middle: the
 * fade-out, the change, then the fade-in. The fade-out holds at 0 until `land`
 * has run, and the fade-in starts only after it. So the change never shows at
 * full opacity, however late the main thread runs. A timer at the middle can
 * fire after the fade-in has begun.
 *
 * `land` must apply the change before it returns: the fade-in starts right
 * after it. `from` is the opacity the fade-out starts at: a leaving element
 * fades out from where it is.
 *
 * @example
 * ```
 * const dip = playReducedMotionDip(scroller, fade, () => scroller.scrollTo({top}));
 * // A newer change replaces it:
 * dip.cancel();
 * ```
 */
export function playReducedMotionDip(
  element: Element,
  fade: ReducedMotionFade,
  land: () => void,
  from = 1,
): ReducedMotionDip {
  const half = fade.duration / 2;
  let isCancelled = false;
  let fadeIn: Animation | null = null;
  const fadeOut = element.animate(
    [{opacity: from, easing: fade.easing}, {opacity: 0}],
    {duration: half, fill: 'forwards'},
  );
  fadeOut.finished.then(
    () => {
      if (isCancelled) {
        return;
      }
      land();
      // The fade-in holds 0 until it starts: after a long stall, its start can
      // come after the frame that runs this.
      fadeIn = element.animate(
        [{opacity: 0, easing: fade.easing}, {opacity: 1}],
        {duration: half, fill: 'backwards'},
      );
      // The fade-in keeps the dip's own schedule: it starts where the fade-out
      // ended, so the dip keeps its length. The clock is read after the
      // landing, because a frame's timestamp does not count the landing's own
      // work. After a long stall, half of the fade-in still plays.
      const fadeOutEnd = endTime(fadeOut, half);
      if (fadeOutEnd != null) {
        fadeIn.startTime = Math.max(fadeOutEnd, performance.now() - half / 2);
      }
      // The fade-in now holds the opacity, so the held 0 can go.
      fadeOut.cancel();
    },
    // A cancelled fade-out rejects `finished`: nothing lands.
    () => {},
  );
  return {
    cancel() {
      isCancelled = true;
      fadeOut.cancel();
      fadeIn?.cancel();
    },
  };
}

/** When `animation` was due to end, on its timeline (ms), if it has started. */
function endTime(animation: Animation, duration: number): number | null {
  const start = animation.startTime;
  return typeof start === 'number' ? start + duration : null;
}
