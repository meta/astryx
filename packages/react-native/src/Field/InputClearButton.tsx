// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InputClearButton — the clear (×) action every input with `hasClear` draws (core InputClearButton).
 * @input label (the contextual accessible name, e.g. "Clear, Search"), onClick; id/isHidden on the root
 * @output the bare `sm` close glyph (core: a padding-free ghost button, 20 px tall), so it never makes an `sm` box taller;
 *   the localized generic "Clear" is its hint
 * @position at the end of a control box (TextInput here; later batches' inputs reuse it)
 * RN/system control: The field's glyph button (the library Pressable): hit slop to the platform floor, target
 *   audit and the press semantics come from it. Core's `onPointerDown`/`onMouseDown` focus guards are web pointer
 *   details; on touch the caller returns focus to its input in `onClick`.
 * Accessibility: one button named by `label`; the generic "Clear" tooltip is its hint (A §4.5), the glyph decorative.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useStrings} from '../i18n/strings';
import {FIELD_CLEAR_ICON} from './Field.styles';
import {FieldGlyphButton} from './internal/FieldGlyphButton';
import type {InputClearButtonCoreProps} from './InputClearButton.contract';
import {useInputClearButtonStyles} from './InputClearButton.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import type {OneOfPress} from '../internal/pressProps';

/** Core requires `onClick`; React Native's `onPress` is the same press, so the props take either. */
export type InputClearButtonProps = Omit<
  InputClearButtonCoreProps,
  'onClick' | 'onPress'
> &
  OneOfPress &
  RNBaseProps;

export function InputClearButton({
  label,
  onClick: onClickProp,
  onPress,
  ...base
}: InputClearButtonProps): React.JSX.Element {
  useInspectable('InputClearButton', base);
  // The props require one of the two (OneOfPress), so the fallback never runs; it keeps the type a handler.
  const onClick = pressHandler(onPress, onClickProp) ?? (() => undefined);
  const s = useInputClearButtonStyles();
  const strings = useStrings();
  const baseProps = baseTargetProps(base);
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <FieldGlyphButton
        component="InputClearButton"
        part="button"
        label={label}
        hint={strings.clear}
        icon={FIELD_CLEAR_ICON}
        isDisabled={false}
        onClick={() => onClick()}
      />
    </View>
  );
}
