// Copyright (c) Meta Platforms, Inc. and affiliates.

// FieldStatus styles (rn-library.md section 4; proposal B §2.2). The message box is the status tone's muted fill with
// its on-colour words. `attached` squares its top corners so it reads as part of the control above it (the field shell
// slides it under the control's lower half); `detached` is a separate rounded box below, led by the status icon.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textStyle} from '../theme/typography';
import type {FieldStatusCoreProps} from './FieldStatus.contract';

export type FieldStatusType = FieldStatusCoreProps['type'];

/** Core FieldStatus detached icon: the semantic status glyph at icon size `sm`. */
export const FIELD_STATUS_ICON_SLOT = 'sm' as const;
export const FIELD_STATUS_ICONS = {
  error: 'error',
  warning: 'warning',
  success: 'success',
} as const;

export const useFieldStatusStyles = createStyles(a => {
  const c = a.tokens.color;
  const tone = (
    fill: ColorValue,
    words: ColorValue,
  ): {fill: ViewStyle; words: TextStyle & {color: ColorValue}} => ({
    fill: {backgroundColor: fill},
    words: {color: words},
  });
  const tones: Record<
    FieldStatusType,
    {fill: ViewStyle; words: TextStyle & {color: ColorValue}}
  > = {
    error: tone(c.errorMuted, c.onErrorMuted),
    warning: tone(c.warningMuted, c.onWarningMuted),
    success: tone(c.successMuted, c.onSuccessMuted),
  };
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: a.tokens.space.s1,
      paddingHorizontal: a.tokens.space.s2,
      // Core FieldStatus: `spacing-2` on every side (attached adds the control's overlap above it).
      paddingVertical: a.tokens.space.s2,
      borderRadius: a.tokens.radius.element,
    },
    attached: {borderTopStartRadius: 0, borderTopEndRadius: 0},
    detached: {marginTop: a.tokens.space.s1},
    message: {...textStyle(a, 'supporting'), flexShrink: 1},
    fill: {
      error: tones.error.fill,
      warning: tones.warning.fill,
      success: tones.success.fill,
    },
    words: {
      error: tones.error.words,
      warning: tones.warning.words,
      success: tones.success.words,
    },
  };
});
