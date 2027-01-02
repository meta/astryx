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
  /** Set when the field is disabled, so the form posts nothing for it. */
  disabled?: true;
}

/** Configuration for createInputMask. */
export interface InputMaskOptions {
  /** Pattern where `#` marks a digit slot; every other character is a literal. */
  mask: string;
  /** The raw digits, with none of the pattern's literals. */
  value: string;
  /** Called with the raw value and the input event after a change. */
  onChange: (value: string, event: Event) => void;
  /** Form name for the raw value. With it, `hiddenInputProps` is returned. */
  htmlName?: string;
  /** The field is disabled: a disabled field submits nothing. */
  isDisabled?: boolean;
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
  /** Present only with the `htmlName` option. */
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
 * The digits of a pasted text that follows the pattern from `at`: a digit at
 * each slot and the pattern's own character at each literal. Null when the
 * text does not follow the pattern there.
 */
function slotDigitsOfShapedText(
  text: string,
  mask: string,
  at: number,
): string | null {
  let digits = '';
  for (let index = 0; index < text.length; index += 1) {
    const expected = mask[at + index];
    const char = text[index];
    if (expected === undefined) {
      return null;
    }
    if (expected === '#') {
      if (!/\d/.test(char)) {
        return null;
      }
      digits += char;
    } else if (char !== expected) {
      return null;
    }
  }
  return digits;
}

/** Keeps the characters that tell a country code from other digits. */
function codeCharacters(text: string): string {
  return text.replace(/[^\d+]/g, '');
}

/**
 * Raw value after a change, and the number of digits before the caret.
 *
 * The edited region is the part that differs from the previous display. Only
 * typed digits leave the raw value, so a deleted literal cannot shift the
 * digits around it. A literal digit stays a literal.
 *
 * A paste that follows the pattern's shape from where it lands reads its
 * literal positions as literals. Another paste can carry the pattern's leading
 * literals, such as a country code: they are dropped from a paste at the start
 * that begins with them, and from an insertion with more digits than the
 * pattern has slots.
 */
function readChangeValue(
  nextDisplay: string,
  previousDisplay: string,
  previousRaw: string,
  mask: string,
  inputType: string | undefined,
  caret: number | null,
  data: string | null,
): {raw: string; caretCount: number; insertedText: string} {
  // The caret marks the end of the edit. Bounding both ends by it keeps an
  // edit next to an equal character at the caret, not at the end of the run.
  // For an insertion, a replacement or a composition that reports its data,
  // the edit starts data.length before the caret; bounding the prefix there
  // keeps a typed digit that equals a replaced literal digit at the edit.
  const delta = nextDisplay.length - previousDisplay.length;
  const insertedByData =
    data != null &&
    data.length > 0 &&
    (inputType === 'insertText' ||
      inputType === 'insertReplacementText' ||
      inputType === 'insertCompositionText')
      ? data.length
      : 0;
  const prefixLimit =
    caret == null
      ? Infinity
      : Math.max(caret - Math.max(delta, insertedByData, 0), 0);
  const suffixLimit =
    caret == null ? Infinity : Math.max(nextDisplay.length - caret, 0);
  let prefixLength = 0;
  const shortest = Math.min(nextDisplay.length, previousDisplay.length);
  while (
    prefixLength < shortest &&
    prefixLength < prefixLimit &&
    nextDisplay[prefixLength] === previousDisplay[prefixLength]
  ) {
    prefixLength += 1;
  }
  let suffixLength = 0;
  while (
    suffixLength < shortest - prefixLength &&
    suffixLength < suffixLimit &&
    nextDisplay[nextDisplay.length - 1 - suffixLength] ===
      previousDisplay[previousDisplay.length - 1 - suffixLength]
  ) {
    suffixLength += 1;
  }
  const insertedText = nextDisplay.slice(
    prefixLength,
    nextDisplay.length - suffixLength,
  );
  let inserted = digitsOnly(insertedText);
  const start = typedDigitsBefore(previousDisplay.slice(0, prefixLength), mask);
  const end = typedDigitsBefore(
    previousDisplay.slice(0, previousDisplay.length - suffixLength),
    mask,
  );
  const capacity = slotCount(mask);
  const prefix = leadingLiteralDigits(mask);
  const firstSlot = mask.indexOf('#');
  const prefixCode = codeCharacters(
    firstSlot < 0 ? mask : mask.slice(0, firstSlot),
  );
  const isPaste = inputType === 'insertFromPaste' || insertedText.length > 1;
  const shapedDigits = isPaste
    ? slotDigitsOfShapedText(insertedText, mask, prefixLength)
    : null;
  if (shapedDigits != null) {
    inserted = shapedDigits;
  }
  const pasteStartsWithPrefix =
    shapedDigits == null &&
    isPaste &&
    start === 0 &&
    prefixCode.length > 0 &&
    codeCharacters(insertedText).startsWith(prefixCode);
  if (
    shapedDigits == null &&
    prefix.length > 0 &&
    inserted.startsWith(prefix) &&
    (pasteStartsWithPrefix || inserted.length > capacity)
  ) {
    inserted = inserted.slice(prefix.length);
  }
  const raw = (
    previousRaw.slice(0, start) +
    inserted +
    previousRaw.slice(end)
  ).slice(0, capacity);
  return {
    raw,
    caretCount: Math.min(start + inserted.length, raw.length),
    insertedText,
  };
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
  caret: number | null,
): {start: number; end: number} | null {
  if (nextDisplay.length >= previousDisplay.length) {
    return null;
  }
  // The removed range starts at the caret, so the shared prefix cannot run
  // past it into a typed digit equal to the literal.
  const prefixLimit = caret == null ? Infinity : Math.max(caret, 0);
  let prefixLength = 0;
  while (
    prefixLength < nextDisplay.length &&
    prefixLength < prefixLimit &&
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
    return Math.max(mask.indexOf('#'), 0);
  }
  let displayIndex = 0;
  let seen = 0;
  for (let maskIndex = 0; maskIndex < mask.length; maskIndex += 1) {
    if (seen === rawCount) {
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
  data?: string | null,
): string {
  const nextDisplay = input.value;
  const previousDisplay = formatMaskedValue(previousRaw, mask);
  const caret = input.selectionEnd;
  const {raw, caretCount, insertedText} = readChangeValue(
    nextDisplay,
    previousDisplay,
    previousRaw,
    mask,
    inputType,
    caret,
    data ?? null,
  );
  const display = formatMaskedValue(raw, mask);
  input.value = display;
  // Cross a deleted separator run only when the edit inserted nothing; an
  // edit that retyped a digit over a selection keeps the caret at the edit.
  const literals =
    raw === previousRaw && insertedText.length === 0
      ? removedLiteralRange(nextDisplay, previousDisplay, mask, caret)
      : null;
  let position = displayIndexForRawCount(caretCount, mask);
  if (literals != null) {
    // Cross the whole run of literals, so the next key reaches a digit.
    position = literals.start;
    if (inputType === 'deleteContentForward') {
      position = literals.end;
      while (position < display.length && mask[position] !== '#') {
        position += 1;
      }
    } else {
      while (position > 0 && mask[position - 1] !== '#') {
        position -= 1;
      }
    }
  }
  input.setSelectionRange(position, position);
  return raw;
}

/** Hidden input props that post the raw value under a form name. */
export function hiddenInputPropsFor(
  htmlName: string,
  value: string,
  isDisabled: boolean,
): InputMaskHiddenInput {
  return isDisabled
    ? {type: 'hidden', name: htmlName, value, disabled: true}
    : {type: 'hidden', name: htmlName, value};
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
  htmlName,
  isDisabled = false,
}: InputMaskOptions): InputMask {
  const display = formatMaskedValue(value, mask);
  const inputProps: InputMaskElement = {
    value: display,
    onChange: event => {
      const input = event.target as HTMLInputElement;
      // An edit that leaves the text as it was changes nothing. React fires
      // no change event for it, so the hook never sees it either.
      if (input.value === display) {
        return;
      }
      onChange(
        applyMaskedEdit(
          input,
          value,
          mask,
          (event as InputEvent).inputType,
          (event as InputEvent).data,
        ),
        event,
      );
    },
    inputMode: 'numeric',
  };
  return htmlName == null
    ? {inputProps}
    : {
        inputProps,
        hiddenInputProps: hiddenInputPropsFor(htmlName, value, isDisabled),
      };
}
