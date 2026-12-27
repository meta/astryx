// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TextInput — a single-line text field (core TextInput), shared view: core props only.
 * @input label, value + onChange, type (text | password | email), size, placeholder, description, isOptional/isRequired,
 *   isLabelHidden, labelTooltip, startIcon, status + statusVariant, hasClear, isLoading, isDisabled + disabledMessage,
 *   isReadOnly, onEnter, hasAutoFocus, onFocus/onBlur (library additions) (the touch-keyboard props are in the ios/android views); id/isHidden on the control; ref → InputHandle
 * @output label block, a bordered box holding the RN TextInput (start icon, spinner, status icon, clear), the status
 * @position forms and filter bars; inside an InputGroup it drops its own shell and border and joins the group's
 * RN/system control: React Native `TextInput` (the platform text field: keyboard, selection, IME, autofill).
 * Accessibility: the field carries the name (label, required, error message + "invalid") and the hint (description,
 *   other status, disabled reason); the visible label is hidden from screen readers so nothing is read twice. On
 *   Android the input is also labelled by a hidden Text holding that name.
 * Composition: Field/internal FieldShell + ControlBox + InputClearButton; one body in TextInput.shared.tsx.
 */
import type React from 'react';
import type {InputHandle, RNBaseProps} from '../contract/base';
import type {TextInputCoreProps} from './TextInput.contract';
import {TextInputBody} from './TextInput.shared';

export type TextInputProps = TextInputCoreProps & RNBaseProps;

export const TextInput: React.ForwardRefExoticComponent<
  TextInputProps & React.RefAttributes<InputHandle>
> = TextInputBody;
