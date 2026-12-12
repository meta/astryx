// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TextArea — a multi-line text field (core TextArea), Android view.
 * @input label, value + onChange, rows, maxLength (counter), size, placeholder, description, isOptional/isRequired,
 *   isLabelHidden, labelTooltip, startIcon, status + statusVariant, isLoading, isDisabled + disabledMessage, isReadOnly,
 *   hasAutoFocus, onFocus/onBlur (no event argument), touch keyboard (enterKeyHint, inputMode, autoCapitalize, hasAutoCorrect, hasSpellCheck = true); id/isHidden on the control; ref → InputHandle
 * @output label block, a bordered box holding a multi-line RN TextInput `rows` lines tall and the counter, the status
 * @position comments, descriptions, messages (not inside an InputGroup, as core)
 * RN/system control: React Native `TextInput` with `multiline` (the platform text view). Return stays a line break.
 * Accessibility: the field carries the name and hint as TextInput does; the counter is its own element (count/max)
 *   and the count is announced once when it passes maxLength (core: the counter turns red and shows a warning icon).
 * Composition: Field/internal FieldShell + ControlBox; one body in TextArea.shared.tsx.
 */
import type React from 'react';
import type {InputHandle, RNBaseProps} from '../contract/base';
import type {
  TextAreaCoreProps,
  TextAreaAndroidProps,
} from './TextArea.contract';
import {TextAreaBody} from './TextArea.shared';

export type TextAreaProps = TextAreaCoreProps &
  TextAreaAndroidProps &
  RNBaseProps;

export const TextArea: React.ForwardRefExoticComponent<
  TextAreaProps & React.RefAttributes<InputHandle>
> = TextAreaBody;
