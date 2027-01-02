// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file monthYearToggle.stylex.ts
 * @input The theme's duration and easing tokens and the reduced-motion fade
 * @output Exports `monthYearToggleStyles`: the timing of the bottom-sheet
 *   calendars' month/year toggle and the title chevron's turn
 * @position Shared by TouchDateField.tsx and TouchDateTimeField.tsx, so both
 *   sheets toggle on one definition
 *
 * The bottom-sheet calendar's toggle plays the theme duration token nearest
 * UIDatePicker's measured 0.25 s in the Storybook theme, 225 ms there
 * (`motion/uikit/datePicker.ts` `calendar.monthYearToggle`), under every
 * pointer: the motion follows the sheet, not the pointer. A part that arrives
 * eases on the entrance curve. A transition takes the curve of the state it
 * goes to, so the hidden style carries the exit curve. The chevron's turn
 * takes the move curve. Under Reduced Motion the parts cross-fade on the
 * policy's fade and the chevron lands at once.
 */

import * as stylex from '@stylexjs/stylex';
import {durationVars, easeVars} from '../theme/tokens.stylex';
import {
  reducedMotionFadeConsts,
  reducedMotionTransform,
} from '../motion/reducedMotion.stylex';

const TOGGLE_DURATION = durationVars['--duration-medium-min'];
const TOGGLE_ENTRANCE = easeVars['--ease-entrance'];
const TOGGLE_EXIT = easeVars['--ease-exit'];
const TOGGLE_TURN = easeVars['--ease-move'];

export const monthYearToggleStyles = stylex.create({
  // A part that fades with the toggle.
  fade: {
    transitionProperty: 'opacity, visibility',
    transitionDuration: {
      default: TOGGLE_DURATION,
      '@media (prefers-reduced-motion: reduce)':
        reducedMotionFadeConsts.duration,
    },
    transitionTimingFunction: {
      default: TOGGLE_ENTRANCE,
      '@media (prefers-reduced-motion: reduce)': reducedMotionFadeConsts.easing,
    },
  },
  // A fading part's hidden state: it leaves on the exit curve.
  fadeHidden: {
    transitionTimingFunction: {
      default: TOGGLE_EXIT,
      '@media (prefers-reduced-motion: reduce)': reducedMotionFadeConsts.easing,
    },
  },
  // The layer beneath the wheels: covered and uncovered, never faded. Its
  // `visibility` holds as long as the fade above it.
  visibilityFollow: {
    transitionProperty: 'visibility',
    transitionDuration: {
      default: TOGGLE_DURATION,
      '@media (prefers-reduced-motion: reduce)':
        reducedMotionFadeConsts.duration,
    },
  },
  // The title chevron points along the reading direction and turns a quarter
  // turn down for the wheels (datePicker.calendar.monthYearToggle.
  // chevronTurnDegrees). Mirrored under RTL, with the same function list in
  // both states, so the turn stays a turn. Under Reduced Motion it does not
  // turn.
  chevron: {
    display: 'inline-flex',
    flexShrink: 0,
    transform: {
      default: 'rotate(-90deg)',
      ':is([dir="rtl"] *)': 'scaleX(-1) rotate(-90deg)',
    },
    transitionProperty: 'transform',
    transitionDuration: {
      default: `calc(${TOGGLE_DURATION} * ${reducedMotionTransform.factor} + ${reducedMotionTransform.settle})`,
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
    transitionTimingFunction: TOGGLE_TURN,
  },
  chevronOpen: {
    transform: {
      default: 'rotate(0deg)',
      ':is([dir="rtl"] *)': 'scaleX(-1) rotate(0deg)',
    },
  },
});
