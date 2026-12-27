// Copyright (c) Meta Platforms, Inc. and affiliates.

// NumberInput styles (rn-library.md section 4; proposal B §2.2). The control box, words, units and label block are
// the field family's shared table (`useFieldStyles` in Field/Field.styles.ts). NumberInput adds the touch keyboard
// for the values it accepts.
import type {KeyboardTypeOptions} from 'react-native';
import {isIOS} from '../platform/constants';
import {createStyles} from '../styles/createStyles';

/**
 * The touch keyboard for the accepted values. Negatives need a minus key: iOS's `numeric` is the decimal pad (no minus),
 * so iOS takes `numbers-and-punctuation`; Android's `numeric` is a signed number keyboard. Integers otherwise take the
 * number pad, other values the decimal pad.
 */
export function numberKeyboard(
  allowsNegative: boolean,
  isIntegerOnly: boolean,
): KeyboardTypeOptions {
  if (allowsNegative) {
    return isIOS() ? 'numbers-and-punctuation' : 'numeric';
  }
  return isIntegerOnly ? 'number-pad' : 'decimal-pad';
}

/**
 * The pads have no return key on iOS; React Native adds its Done bar above them only when a return key type is set, and
 * Android shows the IME's done action. Either submits (onEnter).
 */
export const NUMBER_RETURN_KEY = 'done' as const;

export const useNumberInputStyles = createStyles(a => ({
  units: {flexShrink: 0, marginStart: a.tokens.space.s0_5},
  grouped: {flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'stretch'},
  /** hasNumberSteppers: − and + at the field's end, rounded inside the box. */
  // 28 dp buttons with 8 dp of hit slop all round: 44 dp targets that do not overlap across the 16 dp gap.
  steppers: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    marginStart: a.scaled(8),
    columnGap: a.scaled(16),
  },
  stepper: {
    width: a.scaled(28),
    height: a.scaled(28),
    borderRadius: a.tokens.radius.inner,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: a.tokens.color.backgroundMuted,
  },
  stepperPressed: {opacity: 0.7},
  stepperOff: {backgroundColor: 'transparent'},
  stepperHitSlop: {
    top: a.scaled(8),
    bottom: a.scaled(8),
    left: a.scaled(8),
    right: a.scaled(8),
  },
}));
