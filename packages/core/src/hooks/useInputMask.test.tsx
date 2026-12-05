// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useInputMask.test.tsx
 * @input Uses Vitest and React Testing Library
 * @output Tests for masked formatting, raw values and caret placement
 */

import {act, renderHook} from '@testing-library/react';
import type {ChangeEvent} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {formatMaskedValue, useInputMask} from './useInputMask';

/** Input whose value and selection a TextInput change event carries. */
function changeEvent(
  display: string,
  caret?: number,
): ChangeEvent<HTMLInputElement> {
  const input = document.createElement('input');
  input.value = display;
  if (caret != null) {
    input.setSelectionRange(caret, caret);
  }
  return {
    target: input,
    currentTarget: input,
  } as unknown as ChangeEvent<HTMLInputElement>;
}

describe('formatMaskedValue', () => {
  it('inserts literals and stops at the last filled slot', () => {
    expect(formatMaskedValue('5551234567', '(###) ###-####')).toBe(
      '(555) 123-4567',
    );
    expect(formatMaskedValue('555', '(###) ###-####')).toBe('(555');
    expect(formatMaskedValue('', '(###) ###-####')).toBe('');
  });

  it('clamps a value longer than the pattern', () => {
    expect(formatMaskedValue('555123456789', '(###) ###-####')).toBe(
      '(555) 123-4567',
    );
  });
});

describe('useInputMask', () => {
  it('spreads a formatted controlled value and reports raw digits', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({
        mask: '(###) ###-####',
        value: '5551234567',
        onChange,
      }),
    );

    expect(result.current.inputProps.value).toBe('(555) 123-4567');
    expect(result.current.inputProps.inputMode).toBe('numeric');
    expect(result.current.rawValue).toBe('5551234567');

    const event = changeEvent('(555) 123-45678');
    act(() => result.current.inputProps.onChange('(555) 123-45678', event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
    expect(event.currentTarget.value).toBe('(555) 123-4567');
  });

  it('does not count a literal digit when it is deleted', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({
        mask: '(+1) ### ### ####',
        value: '5551234567',
        onChange,
      }),
    );

    // Backspace after the literal '1' removes it from the display only.
    const event = changeEvent('(+ ) 555 123 4567', 2);
    act(() => result.current.inputProps.onChange('(+ ) 555 123 4567', event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
    expect(event.currentTarget.value).toBe('(+1) 555 123 4567');
  });

  it('reads a pasted value that carries the country code', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: '(+1) ### ### ####', value: '', onChange}),
    );

    const event = changeEvent('+1 555 123 4567');
    act(() => result.current.inputProps.onChange('+1 555 123 4567', event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
  });

  it('keeps the caret at the edited digit after a mid-value deletion', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({
        mask: '(###) ###-####',
        value: '5551234567',
        onChange,
      }),
    );

    // The first '1' of the exchange is deleted; the caret sits where it was.
    const event = changeEvent('(555) 23-4567', 6);
    act(() => result.current.inputProps.onChange('(555) 23-4567', event));

    expect(onChange).toHaveBeenCalledWith('555234567', event);
    expect(event.currentTarget.value).toBe('(555) 234-567');
    expect(event.currentTarget.selectionStart).toBe(6);
  });

  it('deletes the digit before a separator on Backspace', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({
        mask: '(###) ###-####',
        value: '5551234567',
        onChange,
      }),
    );

    // The caret sits just after '-'; Backspace removed only the separator.
    const event = changeEvent('(555) 1234567', 9);
    act(() => result.current.inputProps.onChange('(555) 1234567', event));

    expect(onChange).toHaveBeenCalledWith('555124567', event);
    expect(event.currentTarget.value).toBe('(555) 124-567');
    expect(event.currentTarget.selectionStart).toBe(8);
  });
});
