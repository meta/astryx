// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The InputHandle every library text field exposes: focus, blur and isFocused on the RN TextInput (DECISIONS A6), never
 * the node itself. `native` is the OS text box's handle when the field presents natively (whichever is mounted answers).
 * Its own module so the drawn search box (src/SearchField) and TextInput, which draws it for `type="search"`, can both
 * use it without importing each other.
 */
import React from 'react';
import type {TextInputInstance} from 'react-native';
import type {InputHandle} from '../../contract/base';
import type {NativeTextInputHandle} from '../../platform/presentation/controls';

export function useInputHandle(
  ref: React.ForwardedRef<InputHandle>,
  inner: React.RefObject<TextInputInstance | null>,
  native?: React.RefObject<NativeTextInputHandle | null>,
): void {
  React.useImperativeHandle(
    ref,
    () => ({
      focus: () => (inner.current ?? native?.current)?.focus(),
      blur: () => (inner.current ?? native?.current)?.blur(),
      isFocused: () => (inner.current ?? native?.current)?.isFocused() ?? false,
    }),
    [inner, native],
  );
}
