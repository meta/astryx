// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectionRadio.tsx
 * @input React, the radio indicator, shared focus-ring and press helpers
 * @output SelectionRadio, the native radio a single-selection row holds
 * @position Private to useTableSingleSelection; the row checkbox's radio
 *   sibling
 *
 * It mirrors the row checkbox's control: a visually hidden native input over
 * the theme's `radio` indicator, the indicator's own focus ring, the shared
 * press paint and the coarse-pointer hit area. A disabled radio stays
 * focusable, as the row checkbox does. RadioListItem draws the same circle,
 * but it needs a RadioList and draws a whole labelled row; a table cell holds
 * only the control, named by its row.
 */

import {useRef} from 'react';
import * as stylex from '@stylexjs/stylex';
import {indicatorScope} from '../../../Indicator/indicator.markers.stylex';
import {useIndicator} from '../../../Indicator/useIndicator';
import {useIndicatorFocusRing} from '../../../hooks/useIndicatorFocusRing';
import {usePressFeedback} from '../../../hooks/usePressFeedback';
import {interactionOverlayStyles} from '../../../utils/interactionOverlay.stylex';
import {pressBoxProps} from '../../../privateAttributes/pressBox.stylex';
import {indicatorPressPaintStyles} from '../../../privateAttributes/press.stylex';
import {registerBoxHold} from '../../../utils/boxHold';
import {rtlStyles} from '../../../utils/rtlStyles';

// The press box below needs the box hold in the press controller.
registerBoxHold();

const styles = stylex.create({
  container: {
    display: 'flex',
    alignItems: 'center',
  },
  radioWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    isolation: 'isolate',
  },
  pressOverlay: {
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: '50%',
      pointerEvents: 'none',
    },
  },
  input: {
    position: 'absolute',
    top: '50%',
    margin: 0,
    padding: 0,
    opacity: 0,
    cursor: {default: 'pointer', ':is([aria-disabled="true"])': 'default'},
    zIndex: 1,
    width: 20,
    height: 20,
  },
  inputCoarse: {
    '@media (pointer: coarse)': {
      minInlineSize: 24,
      minBlockSize: 24,
    },
  },
  indicatorSlot: {
    display: 'contents',
  },
});

export function SelectionRadio({
  name,
  label,
  isChecked,
  isDisabled,
  onChoose,
}: {
  /** The radio group's name: one per Table. */
  name: string;
  label: string;
  isChecked: boolean;
  isDisabled: boolean;
  onChoose: () => void;
}) {
  const pressable = usePressFeedback();
  const RadioControl = useIndicator('radio');
  // The ring goes on the indicator's own element: the native input is hidden,
  // and only the indicator knows its shape.
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const {focusProps} = useIndicatorFocusRing(indicatorRef);

  return (
    <div
      {...(isDisabled ? undefined : pressable)}
      {...stylex.props(
        styles.container,
        !isDisabled && indicatorScope,
        !isDisabled && indicatorPressPaintStyles.handDown,
        !isDisabled && interactionOverlayStyles.pressedAlpha,
      )}>
      <div
        {...(isDisabled ? undefined : pressBoxProps)}
        {...stylex.props(
          styles.radioWrapper,
          !isDisabled && styles.pressOverlay,
          !isDisabled && indicatorPressPaintStyles.activeFill,
          !isDisabled && indicatorPressPaintStyles.image,
        )}
        {...focusProps}>
        <input
          type="radio"
          name={name}
          checked={isChecked}
          aria-disabled={isDisabled ? 'true' : undefined}
          // Every radio is detached from any form: a radio group spans the
          // radios with one name and one form owner, so detaching only the
          // locked ones would split the group. Selection does not submit.
          form=""
          aria-label={label}
          onChange={() => {
            // A disabled radio still takes clicks and arrow keys; React puts
            // the checked state back when the choice is ignored.
            if (!isDisabled) {
              onChoose();
            }
          }}
          {...stylex.props(
            styles.input,
            rtlStyles.centerInline('-50%'),
            styles.inputCoarse,
          )}
        />
        <span ref={indicatorRef} {...stylex.props(styles.indicatorSlot)}>
          <RadioControl
            state={isChecked ? 'checked' : 'unchecked'}
            size="sm"
            isDisabled={isDisabled}
          />
        </span>
      </div>
    </div>
  );
}
