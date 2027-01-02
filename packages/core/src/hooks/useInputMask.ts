// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useInputMask.ts
 * @input Mask pattern, controlled raw value, change callback and form name
 * @output useInputMask, which spreads masked text-entry props onto TextInput
 * @position Hook for numeric digit patterns that format while a person types;
 *   the rules live in inputMask.ts
 *
 * SYNC: When modified, update /packages/core/src/hooks/inputMask.ts
 */

import {useCallback, useMemo, type ChangeEvent} from 'react';
import {
  applyMaskedEdit,
  formatMaskedValue,
  hiddenInputPropsFor,
  type InputMaskHiddenInput,
} from './inputMask';

/** Props spread onto TextInput. */
// eslint-disable-next-line @astryx/require-base-props, @astryx/require-ref-prop -- the spread carries exactly value, onChange and inputMode; a ref or any other TextInput prop would override the caller's own
export interface InputMaskInputProps {
  /** Formatted text for the controlled input. */
  value: string;
  /** TextInput's change handler; it reads the input from the event. */
  onChange: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  /** Every slot takes a digit. A caller's `inputMode` after the spread wins. */
  inputMode: 'numeric';
}

/** Result of useInputMask. */
export interface UseInputMaskReturn {
  /** Spread these onto TextInput. */
  inputProps: InputMaskInputProps;
  /** Spread these onto a hidden input in the form. Present only with `htmlName`. */
  hiddenInputProps?: InputMaskHiddenInput;
}

/** Configuration for useInputMask. */
export interface UseInputMaskOptions {
  /** Pattern where `#` marks a digit slot; every other character is a literal. */
  mask: string;
  /** The raw digits, with none of the pattern's literals. */
  value: string;
  /** Called with the raw value and the change event after a change. */
  onChange: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  /** Form name for the raw value. With it, `hiddenInputProps` is returned. */
  htmlName?: string;
  /** The field is disabled: a disabled field submits nothing. */
  isDisabled?: boolean;
}

/**
 * Format numeric digit patterns while a person types. The hook keeps the caller's
 * value as raw digits and spreads a formatted `value` and `onChange` onto
 * TextInput. Formatting and caret placement happen inside the change event,
 * while the browser still owns the edit, so no layout effect or pending caret
 * state is needed. Keep the value controlled: an uncontrolled default renders
 * an unformatted value on the server. To post the raw value with a form, pass
 * `htmlName` and render an input with `hiddenInputProps`.
 *
 * @example
 * ```
 * const [phone, setPhone] = useState('');
 * const mask = useInputMask({
 *   mask: '(###) ###-####',
 *   value: phone,
 *   onChange: setPhone,
 *   htmlName: 'phone',
 * });
 * <TextInput
 *   label="Phone"
 *   description="Format: (555) 555-5555"
 *   {...mask.inputProps}
 * />
 * <input {...mask.hiddenInputProps} />
 * ```
 */
export function useInputMask({
  mask,
  value,
  onChange,
  htmlName,
  isDisabled = false,
}: UseInputMaskOptions): UseInputMaskReturn {
  const display = useMemo(() => formatMaskedValue(value, mask), [value, mask]);

  const handleChange = useCallback(
    (_value: string, event: ChangeEvent<HTMLInputElement>) => {
      const {inputType, data} = event.nativeEvent as InputEvent;
      onChange(
        applyMaskedEdit(event.target, value, mask, inputType, data),
        event,
      );
    },
    [mask, onChange, value],
  );

  const inputProps: InputMaskInputProps = {
    value: display,
    onChange: handleChange,
    inputMode: 'numeric',
  };
  return htmlName == null
    ? {inputProps}
    : {
        inputProps,
        hiddenInputProps: hiddenInputPropsFor(htmlName, value, isDisabled),
      };
}
