// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useInputMask.ts
 * @input Mask pattern, controlled raw value and change callback
 * @output useInputMask, which spreads masked text-entry props onto TextInput
 * @position Hook for fixed-shape text fields that format while a person types
 */

import {useCallback, useMemo, type ChangeEvent, type Ref} from 'react';
import type {BaseProps} from '../BaseProps';

/** Props spread onto the input element that owns the mask. */
export interface InputMaskInputProps extends Omit<
  BaseProps<HTMLInputElement>,
  'onChange' | 'value'
> {
  /** Formatted text for the controlled input. */
  value: string;
  /** Reports raw digits in the caller's value shape. */
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  /** Keeps a phone keypad on touch devices. */
  inputMode: 'numeric';
  /** Ref to the masked input. */
  ref?: Ref<HTMLInputElement>;
}

/** Result of useInputMask. */
export interface UseInputMaskReturn {
  /** Spread these onto TextInput. */
  inputProps: InputMaskInputProps;
  /** Current raw value. */
  rawValue: string;
}

/** Configuration for useInputMask. */
export interface UseInputMaskOptions {
  /** Pattern where `#` marks a digit slot; every other character is a literal. */
  mask: string;
  /** Raw value in the caller's own shape, typically digits only. */
  value: string;
  /** Called with the raw value after a change. */
  onChange: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
}

/** Digits from a string, including literals from the pattern. */
function digitsOnly(text: string): string {
  return text.replace(/\D/g, '');
}

/** Number of digit slots in a pattern. */
function slotCount(mask: string): number {
  let count = 0;
  for (const char of mask) {
    if (char === '#') {
      count += 1;
    }
  }
  return count;
}

/**
 * Literal digits that precede the first slot. A complete value pasted from
 * another source may carry these, and they must not become typed digits.
 */
function leadingLiteralDigits(mask: string): string {
  const firstSlot = mask.indexOf('#');
  return digitsOnly(firstSlot < 0 ? mask : mask.slice(0, firstSlot));
}

/**
 * Format a raw value against the pattern. Formatting stops at the last filled
 * slot, so an empty field shows no placeholders and needs no extra DOM.
 */
export function formatMaskedValue(value: string, mask: string): string {
  let display = '';
  let rawIndex = 0;
  for (let maskIndex = 0; maskIndex < mask.length; maskIndex += 1) {
    const char = mask[maskIndex];
    if (char === '#') {
      if (rawIndex >= value.length) {
        break;
      }
      display += value[rawIndex];
      rawIndex += 1;
    } else if (mask.slice(maskIndex).includes('#') && rawIndex < value.length) {
      // Keep a literal only when a later slot still has a digit to show.
      display += char;
    }
  }
  return display;
}

/** Typed digits before a slice of the display. */
function typedDigitsBefore(display: string, mask: string): number {
  let count = 0;
  let displayIndex = 0;
  for (const char of mask) {
    if (displayIndex >= display.length) {
      break;
    }
    if (char === '#') {
      if (!/\d/.test(display[displayIndex])) {
        break;
      }
      count += 1;
      displayIndex += 1;
    } else if (display[displayIndex] === char) {
      displayIndex += 1;
    }
  }
  return count;
}

/**
 * Raw value after a change. The edited region is the part that differs from
 * the previous display, so a deleted literal cannot shift the digits around it.
 * A complete pasted value carries more digits than the pattern has slots.
 */
function readChangeValue(
  nextDisplay: string,
  previousDisplay: string,
  previousRaw: string,
  mask: string,
): string {
  const capacity = slotCount(mask);
  const digits = digitsOnly(nextDisplay);
  if (digits.length > capacity) {
    const prefix = leadingLiteralDigits(mask);
    const pasted =
      prefix.length > 0 && digits.startsWith(prefix)
        ? digits.slice(prefix.length)
        : digits;
    return pasted.slice(0, capacity);
  }
  let prefixLength = 0;
  const shortest = Math.min(nextDisplay.length, previousDisplay.length);
  while (
    prefixLength < shortest &&
    nextDisplay[prefixLength] === previousDisplay[prefixLength]
  ) {
    prefixLength += 1;
  }
  let suffixLength = 0;
  while (
    suffixLength < shortest - prefixLength &&
    nextDisplay[nextDisplay.length - 1 - suffixLength] ===
      previousDisplay[previousDisplay.length - 1 - suffixLength]
  ) {
    suffixLength += 1;
  }
  const inserted = digitsOnly(
    nextDisplay.slice(prefixLength, nextDisplay.length - suffixLength),
  );
  const deleted = digitsOnly(
    previousDisplay.slice(prefixLength, previousDisplay.length - suffixLength),
  );
  const start = typedDigitsBefore(previousDisplay.slice(0, prefixLength), mask);
  return (
    previousRaw.slice(0, start) +
    inserted +
    previousRaw.slice(start + deleted.length)
  );
}

/** Display index just after a given number of typed digits. */
function displayIndexForRawCount(rawCount: number, mask: string): number {
  if (rawCount === 0) {
    return 0;
  }
  let displayIndex = 0;
  let seen = 0;
  for (let maskIndex = 0; maskIndex < mask.length; maskIndex += 1) {
    if (seen === rawCount) {
      // The caret sits at the next digit slot, past literals from this group.
      let nextSlot = maskIndex;
      while (nextSlot < mask.length && mask[nextSlot] !== '#') {
        nextSlot += 1;
      }
      return nextSlot;
    }
    if (mask[maskIndex] === '#') {
      seen += 1;
      displayIndex += 1;
    } else {
      displayIndex += 1;
    }
  }
  return displayIndex;
}

/**
 * Format fixed-shape values while a person types. The hook keeps the caller's
 * value as raw digits and spreads a formatted `value` and `onChange` onto
 * TextInput. Formatting and caret placement happen inside the change event,
 * while the browser still owns the edit, so no layout effect or pending caret
 * state is needed. Keep the value controlled: an uncontrolled default renders
 * an unformatted value on the server.
 *
 * @example
 * ```
 * const [phone, setPhone] = useState('');
 * const mask = useInputMask({
 *   mask: '(###) ###-####',
 *   value: phone,
 *   onChange: setPhone,
 * });
 * <TextInput label="Phone" {...mask.inputProps} />
 * ```
 */
export function useInputMask({
  mask,
  value,
  onChange,
}: UseInputMaskOptions): UseInputMaskReturn {
  const display = useMemo(() => formatMaskedValue(value, mask), [value, mask]);

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.target;
      const nextDisplay = input.value;
      const raw = readChangeValue(nextDisplay, display, value, mask);
      const caret = input.selectionStart;
      input.value = formatMaskedValue(raw, mask);
      if (caret != null) {
        const rawBeforeCaret = typedDigitsBefore(
          nextDisplay.slice(0, caret),
          mask,
        );
        const position = displayIndexForRawCount(rawBeforeCaret, mask);
        input.setSelectionRange(position, position);
      }
      onChange(raw, event);
    },
    [display, mask, onChange, value],
  );

  return {
    inputProps: {
      value: display,
      onChange: handleChange,
      inputMode: 'numeric',
    },
    rawValue: value,
  };
}
