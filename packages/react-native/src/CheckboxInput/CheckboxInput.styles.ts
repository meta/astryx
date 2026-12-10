// Copyright (c) Meta Platforms, Inc. and affiliates.

// CheckboxInput styles (rn-library.md section 4; proposal B §2.2). The only CheckboxInput file with visual values; the
// box itself is B06's CheckboxIndicator and the label block is B07's field family. The row hugs its content; the box
// sits in a slot one label line tall (grown with the text size) so it stays level with the first line of a wrapped
// label (core aligns the box to the label's first line). The box–label gap is core's `space.s2` at both sizes.
// Shared by CheckboxListItem and RadioListItem rows through internal/ChoicePressable (focus ring, row radius).
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {scaledLineHeight} from '../theme/typography';

export type ChoiceSize = 'sm' | 'md';
/** core passes its loading Spinner into the indicator; the ring sized to sit inside the 20/24 dp box. */
export const CHECKBOX_SPINNER_SIZE = {sm: 'sm', md: 'md'} as const;

export const useCheckboxInputStyles = createStyles(a => {
  const sp = a.tokens.space;
  return {
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      alignSelf: 'flex-start',
      maxWidth: '100%',
      borderRadius: a.tokens.radius.element,
    },
    gap: {sm: {gap: sp.s2}, md: {gap: sp.s2}} satisfies Record<
      ChoiceSize,
      ViewStyle
    >,
    /** The box's slot: one label line tall, so the box is level with the first line. */
    boxSlot: {
      minHeight: scaledLineHeight(a, 'label'),
      justifyContent: 'center',
      flexShrink: 0,
    },
    labelColumn: {flexShrink: 1, minWidth: 0},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
