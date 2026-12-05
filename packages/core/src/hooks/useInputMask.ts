// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useInputMask.ts
 * @input Mask pattern, controlled raw value and change callback
 * @output useInputMask, which spreads masked text-entry props onto TextInput
 * @position Hook for numeric digit patterns that format while a person types
 */

import {useCallback, useMemo, useRef, type ChangeEvent, type Ref} from 'react';
import type {BaseProps} from '../BaseProps';

/** Props spread onto the input element that owns the mask. */
export interface InputMaskInputProps extends Omit<
  BaseProps<HTMLInputElement>,
  'onChange' | 'value'
> {
  /** Formatted text for the controlled input. */
  value: string;
  /** TextInput's change callback, which passes the value before the event. */
  onChange: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  /** Requests a numeric input mode on touch devices. */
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

function digitsOnly(text: string): string {
  return text.replace(/\D/g, '');
}

/** Display index of each digit slot in a pattern. */
function digitSlots(mask: string): number[] {
  const positions: number[] = [];
  let displayIndex = 0;
  for (const char of mask) {
    if (char === '#') {
      positions.push(displayIndex);
    }
    displayIndex += 1;
  }
  return positions;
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
 * Raw value of a displayed edit. A display that follows the pattern reads its
 * digits from the slots, so a literal digit stays a literal. An unformatted
 * paste carries literals of its own; those digits are read once instead.
 */
function readRawValue(display: string, mask: string): string {
  let raw = '';
  let displayIndex = 0;
  let followsPattern = true;
  for (const char of mask) {
    if (displayIndex >= display.length) {
      break;
    }
    if (char === '#') {
      const next = display[displayIndex];
      if (!/\d/.test(next)) {
        followsPattern = false;
        break;
      }
      raw += next;
      displayIndex += 1;
    } else if (display[displayIndex] === char) {
      displayIndex += 1;
    } else {
      followsPattern = false;
      break;
    }
  }
  if (followsPattern && displayIndex < display.length) {
    followsPattern = false;
  }
  if (followsPattern) {
    return raw;
  }
  const digits = digitsOnly(display);
  const prefix = leadingLiteralDigits(mask);
  const pasted =
    prefix.length > 0 && digits.startsWith(prefix)
      ? digits.slice(prefix.length)
      : digits;
  return pasted.slice(0, digitSlots(mask).length);
}

/** The characters a change removed, for a Backspace that crossed a literal. */
function removedText(nextDisplay: string, previousDisplay: string): string {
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
  return previousDisplay.slice(
    prefixLength,
    previousDisplay.length - suffixLength,
  );
}

/** Display index where the caret lands after an edit that changed the value. */
function caretAfterEdit(rawCount: number, mask: string): number {
  if (rawCount === 0) {
    return 0;
  }
  let displayIndex = 0;
  let seen = 0;
  for (let maskIndex = 0; maskIndex < mask.length; maskIndex += 1) {
    if (seen === rawCount) {
      // Land at the next digit slot, past literals from this group.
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
 * Format numeric digit patterns while a person types. The hook keeps the
 * caller's value as raw digits and spreads a formatted `value` and a
 * TextInput-shaped `onChange(value, event)` onto a controlled `TextInput`.
 * Formatting and caret placement happen inside the change event, while the
 * browser still owns the edit, so no layout effect or pending caret state is
 * needed. Keep the value controlled: an uncontrolled default renders an
 * unformatted value on the server.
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
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = useCallback(
    (nextDisplay: string, event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const caret = input.selectionStart;
      let raw = readRawValue(nextDisplay, mask);
      let rawCount = typedDigitsBefore(nextDisplay.slice(0, caret ?? 0), mask);
      let position = caret ?? 0;
      if (raw !== value) {
        position = caretAfterEdit(rawCount, mask);
      } else {
        const removed = removedText(nextDisplay, display);
        // A Backspace that removed only a literal leaves the raw value alone.
        // Delete the digit before the separator so the caret can cross it.
        if (removed.length > 0 && !/\d/.test(removed) && rawCount > 0) {
          const slots = digitSlots(mask);
          raw = value.slice(0, rawCount - 1) + value.slice(rawCount);
          rawCount -= 1;
          position = slots[rawCount - 1] + 1;
        }
      }
      input.value = formatMaskedValue(raw, mask);
      input.setSelectionRange(position, position);
      onChange(raw, event);
    },
    [display, mask, onChange, value],
  );

  return {
    inputProps: {
      value: display,
      onChange: handleChange,
      inputMode: 'numeric',
      ref: inputRef,
    },
    rawValue: value,
  };
}
