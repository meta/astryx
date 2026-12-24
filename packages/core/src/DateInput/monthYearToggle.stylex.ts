// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file monthYearToggle.stylex.ts
 * @input The theme's duration and easing tokens and the reduced-motion fade
 * @output Exports `monthYearToggleStyles`: the timing of the touch date
 *   sheets' month/year toggle and the title chevron's turn
 * @position Shared by TouchDateField.tsx and TouchDateTimeField.tsx, so both
 *   sheets toggle on one definition
 *
 * Under a finger the toggle plays the theme duration token nearest
 * UIDatePicker's measured 0.25 s in the Storybook theme, 225 ms there
 * (`motion/uikit/datePicker.ts` `calendar.monthYearToggle`). A part that
 * arrives eases on the entrance curve. A transition takes the curve of the
 * state it goes to, so the hidden style carries the exit curve. The chevron's
 * turn takes the move curve. Under Reduced Motion a touch screen gets the
 * policy's cross-fade, and a mouse changes at once.
 */

import * as stylex from '@stylexjs/stylex';
import {durationVars, easeVars} from '../theme/tokens.stylex';
import {
  reducedMotionFadeConsts,
  reducedMotionTransform,
} from '../motion/reducedMotion.stylex';

/**
 * The whole surface swap, in one leg.
 *
 * It used to be two: the outgoing surface faded out, then the incoming one
 * faded in, 110ms each. The sequencing existed for one reason — the wheels'
 * panel was transparent, so overlapping the two put the wheels' translucent
 * selection band over the calendar grid and tinted a band-shaped strip of it,
 * which read as "the grey area animates differently from the content".
 *
 * Giving the wheels an opaque background removes the reason. Nothing shows
 * through them, so they can simply fade in ON TOP of a calendar that does not
 * move at all — no empty middle, no outgoing animation, and one duration
 * instead of a wait plus a fade.
 *
 * `--duration-fast` rather than a literal now that this is a whole duration
 * and not half of one.
 */
const SWAP_DURATION = durationVars['--duration-fast'];
const TOGGLE_DURATION = durationVars['--duration-medium-min'];
const TOGGLE_ENTRANCE = easeVars['--ease-entrance'];
const TOGGLE_EXIT = easeVars['--ease-exit'];
const TOGGLE_TURN = easeVars['--ease-move'];

export const monthYearToggleStyles = stylex.create({
  // A part that fades with the toggle. With a mouse it fades linearly on the
  // fast duration, as DateInput's sheet always has.
  fade: {
    transitionProperty: 'opacity, visibility',
    transitionDuration: {
      default: SWAP_DURATION,
      '@media (pointer: coarse)': TOGGLE_DURATION,
      // Last, so they win over the finger's value.
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        reducedMotionFadeConsts.duration,
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
    },
    transitionTimingFunction: {
      default: 'linear',
      '@media (pointer: coarse)': TOGGLE_ENTRANCE,
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        reducedMotionFadeConsts.easing,
    },
  },
  // The same fade, but with a mouse the swap stays instant, as DateTimeInput's
  // sheet always has.
  fadeTouchOnly: {
    transitionProperty: {
      default: 'none',
      '@media (pointer: coarse)': 'opacity, visibility',
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        'none',
    },
    transitionDuration: {
      default: null,
      '@media (pointer: coarse)': TOGGLE_DURATION,
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        reducedMotionFadeConsts.duration,
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
    },
    transitionTimingFunction: {
      default: 'linear',
      '@media (pointer: coarse)': TOGGLE_ENTRANCE,
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        reducedMotionFadeConsts.easing,
    },
  },
  // A fading part's hidden state: it leaves on the exit curve.
  fadeHidden: {
    transitionTimingFunction: {
      default: 'linear',
      '@media (pointer: coarse)': TOGGLE_EXIT,
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        reducedMotionFadeConsts.easing,
    },
  },
  // The layer beneath the wheels: covered and uncovered, never faded. Its
  // `visibility` holds as long as the fade above it.
  visibilityFollow: {
    transitionProperty: 'visibility',
    transitionDuration: {
      default: SWAP_DURATION,
      '@media (pointer: coarse)': TOGGLE_DURATION,
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        reducedMotionFadeConsts.duration,
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
    },
  },
  // DateInput's title chevron. With a mouse it points down and flips up on
  // the fast duration, the one part of the swap that travels, so it keeps
  // `--ease-standard`. Under a finger it points along the reading direction
  // and turns a quarter turn down (datePicker.calendar.monthYearToggle.
  // chevronTurnDegrees). Mirrored under RTL, with the same function list in
  // both states, so the turn stays a turn. Under Reduced Motion it does not
  // turn.
  chevron: {
    transform: {
      default: 'none',
      '@media (pointer: coarse)': {
        default: 'rotate(-90deg)',
        ':is([dir="rtl"] *)': 'scaleX(-1) rotate(-90deg)',
      },
    },
    transitionProperty: 'transform',
    transitionDuration: {
      default: `calc(${SWAP_DURATION} * ${reducedMotionTransform.factor} + ${reducedMotionTransform.settle})`,
      '@media (pointer: coarse)': `calc(${TOGGLE_DURATION} * ${reducedMotionTransform.factor} + ${reducedMotionTransform.settle})`,
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)': '0s',
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
    },
    transitionTimingFunction: {
      default: easeVars['--ease-standard'],
      '@media (pointer: coarse)': TOGGLE_TURN,
    },
  },
  chevronOpen: {
    transform: {
      default: 'rotate(180deg)',
      '@media (pointer: coarse)': {
        default: 'rotate(0deg)',
        ':is([dir="rtl"] *)': 'scaleX(-1) rotate(0deg)',
      },
    },
  },
  // DateTimeInput's title chevron: the same turn under a finger; with a mouse
  // it points down and stays.
  chevronTouchOnly: {
    display: 'inline-flex',
    flexShrink: 0,
    transform: {
      default: 'none',
      '@media (pointer: coarse)': {
        default: 'rotate(-90deg)',
        ':is([dir="rtl"] *)': 'scaleX(-1) rotate(-90deg)',
      },
    },
    transitionProperty: {
      default: 'none',
      '@media (pointer: coarse)': 'transform',
    },
    transitionDuration: {
      default: null,
      '@media (pointer: coarse)': `calc(${TOGGLE_DURATION} * ${reducedMotionTransform.factor} + ${reducedMotionTransform.settle})`,
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)': '0s',
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
    },
    transitionTimingFunction: {
      default: 'ease',
      '@media (pointer: coarse)': TOGGLE_TURN,
    },
  },
  chevronTouchOnlyOpen: {
    transform: {
      default: 'none',
      '@media (pointer: coarse)': {
        default: 'rotate(0deg)',
        ':is([dir="rtl"] *)': 'scaleX(-1) rotate(0deg)',
      },
    },
  },
});
