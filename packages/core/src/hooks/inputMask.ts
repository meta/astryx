// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file inputMask.ts
 * @input Mask pattern, controlled raw value and change callback
 * @output createInputMask, the non-React form of useInputMask, and the pure
 *   formatting, reading and caret rules both share
 * @position Masked text entry with no React; the core of useInputMask
 *   (useInputMask.ts)
 *
 * SYNC: When modified, update /packages/core/src/hooks/useInputMask.ts
 */

/** A hidden input that posts the raw value under a form name. */
export interface InputMaskHiddenInput {
  type: 'hidden';
  name: string;
  /** The raw value, with none of the pattern's literals. */
  value: string;
}

/** Configuration for createInputMask. */
export interface CreateInputMaskOptions {
  /** Pattern where `#` marks a digit slot; every other character is a literal. */
  mask: string;
  /** Raw value in the caller's own shape, typically digits only. */
  value: string;
  /** Called with the raw value and the input event after a change. */
  onChange: (value: string, event: Event) => void;
  /** Form name for the raw value. With it, `hiddenInputProps` is returned. */
  name?: string;
}

/** What a plain input element that owns the mask takes. */
export interface InputMaskElement {
  /** Formatted text for the input. */
  value: string;
  /** Listener for the input's `input` event. */
  onChange: (event: Event) => void;
  /** Every slot takes a digit. */
  inputMode: 'numeric';
}

/** Result of createInputMask. */
export interface InputMask {
  inputProps: InputMaskElement;
  /** Present only with the `name` option. */
  hiddenInputProps?: InputMaskHiddenInput;
}

function digitsOnly(text: string): string {
  return text.replace(/\D/g, '');
}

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
 * the previous display, and only typed digits leave the raw value, so a
 * deleted literal, a literal digit included, cannot shift the digits around
 * it. A whole value pasted from another source can carry the digits of the
 * pattern's leading literals, such as a country code; they are read once.
 */
function readChangeValue(
  nextDisplay: string,
  previousDisplay: string,
  previousRaw: string,
  mask: string,
): string {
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
  let inserted = digitsOnly(
    nextDisplay.slice(prefixLength, nextDisplay.length - suffixLength),
  );
  const start = typedDigitsBefore(previousDisplay.slice(0, prefixLength), mask);
  const end = typedDigitsBefore(
    previousDisplay.slice(0, previousDisplay.length - suffixLength),
    mask,
  );
  const capacity = slotCount(mask);
  const kept = Math.min(previousRaw.length, capacity) - (end - start);
  const prefix = leadingLiteralDigits(mask);
  if (
    inserted.length > capacity - kept &&
    prefix.length > 0 &&
    inserted.startsWith(prefix)
  ) {
    inserted = inserted.slice(prefix.length);
  }
  return (
    previousRaw.slice(0, start) +
    inserted +
    previousRaw.slice(end)
  ).slice(0, capacity);
}

/**
 * The display range an edit removed when it removed only literals, else null.
 * The caret moves past those literals in the direction of the deletion, so
 * the next Backspace or Delete reaches the digit beyond them and no digit
 * moves.
 */
function removedLiteralRange(
  nextDisplay: string,
  previousDisplay: string,
  mask: string,
): {start: number; end: number} | null {
  if (nextDisplay.length >= previousDisplay.length) {
    return null;
  }
  let prefixLength = 0;
  while (
    prefixLength < nextDisplay.length &&
    nextDisplay[prefixLength] === previousDisplay[prefixLength]
  ) {
    prefixLength += 1;
  }
  const removedEnd =
    prefixLength + (previousDisplay.length - nextDisplay.length);
  const typedBefore = typedDigitsBefore(
    previousDisplay.slice(0, prefixLength),
    mask,
  );
  const typedThrough = typedDigitsBefore(
    previousDisplay.slice(0, removedEnd),
    mask,
  );
  return typedBefore === typedThrough
    ? {start: prefixLength, end: removedEnd}
    : null;
}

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
    }
    displayIndex += 1;
  }
  return displayIndex;
}

/**
 * Reads an edit from the input, writes the formatted text and the caret back
 * into it, and returns the raw value. It runs inside the change event, while
 * the browser still owns the edit, so a controlled commit finds the input
 * already holding that text and the caret stays.
 */
export function applyMaskedEdit(
  input: HTMLInputElement,
  previousRaw: string,
  mask: string,
  inputType: string | undefined,
): string {
  const nextDisplay = input.value;
  const previousDisplay = formatMaskedValue(previousRaw, mask);
  const raw = readChangeValue(nextDisplay, previousDisplay, previousRaw, mask);
  const caret = input.selectionStart;
  input.value = formatMaskedValue(raw, mask);
  const literals =
    raw === previousRaw
      ? removedLiteralRange(nextDisplay, previousDisplay, mask)
      : null;
  if (literals != null) {
    const position =
      inputType === 'deleteContentForward' ? literals.end : literals.start;
    input.setSelectionRange(position, position);
  } else if (caret != null) {
    const position = displayIndexForRawCount(
      typedDigitsBefore(nextDisplay.slice(0, caret), mask),
      mask,
    );
    input.setSelectionRange(position, position);
  }
  return raw;
}

/** Hidden input props that post the raw value under a form name. */
export function hiddenInputPropsFor(
  name: string,
  value: string,
): InputMaskHiddenInput {
  return {type: 'hidden', name, value};
}

/**
 * Format numeric digit patterns in an input element that no React tree renders.
 * It takes the options of useInputMask and returns the same concepts. Set the
 * input's `value` and `inputMode` from `inputProps`, add `inputProps.onChange`
 * as its `input` listener, and call again with the new value after each
 * report.
 *
 * @example
 * ```
 * let mask = createInputMask({mask: '(###) ###-####', value: '', onChange});
 * input.value = mask.inputProps.value;
 * input.inputMode = mask.inputProps.inputMode;
 * input.addEventListener('input', event => mask.inputProps.onChange(event));
 * ```
 */
export function createInputMask({
  mask,
  value,
  onChange,
  name,
}: CreateInputMaskOptions): InputMask {
  const inputProps: InputMaskElement = {
    value: formatMaskedValue(value, mask),
    onChange: event => {
      const input = event.target as HTMLInputElement;
      onChange(
        applyMaskedEdit(input, value, mask, (event as InputEvent).inputType),
        event,
      );
    },
    inputMode: 'numeric',
  };
  return name == null
    ? {inputProps}
    : {inputProps, hiddenInputProps: hiddenInputPropsFor(name, value)};
}
