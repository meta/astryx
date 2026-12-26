// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useInputMask.test.tsx
 * @input Uses Vitest and React Testing Library
 * @output Tests for masked formatting, raw values, caret placement, form posts,
 *   server rendering, the returned shape and createInputMask parity
 */

import {act, render, renderHook, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState, type ChangeEvent} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {TextInput} from '../TextInput/TextInput';
import {createInputMask, formatMaskedValue} from './inputMask';
import {useInputMask, type UseInputMaskOptions} from './useInputMask';

const PHONE = '(###) ###-####';
const COUNTRY = '(+1) ### ### ####';

/** Input whose value and selection a change event carries. */
function changeEvent(
  display: string,
  caret?: number,
  inputType?: string,
  data: string | null = null,
): ChangeEvent<HTMLInputElement> {
  const input = document.createElement('input');
  input.value = display;
  if (caret != null) {
    input.setSelectionRange(caret, caret);
  }
  return {
    target: input,
    nativeEvent: {inputType, data},
  } as unknown as ChangeEvent<HTMLInputElement>;
}

/** A masked TextInput whose parent keeps the reported raw value. */
function MaskedPhone({
  initial = '',
  keepsValue = true,
  htmlName,
  isDisabled,
  onReport,
}: {
  initial?: string;
  keepsValue?: boolean;
  htmlName?: string;
  isDisabled?: boolean;
  onReport?: UseInputMaskOptions['onChange'];
}) {
  const [phone, setPhone] = useState(initial);
  const mask = useInputMask({
    mask: PHONE,
    value: phone,
    onChange: (raw, event) => {
      onReport?.(raw, event);
      if (keepsValue) {
        setPhone(raw);
      }
    },
    htmlName,
    isDisabled,
  });
  return (
    <form aria-label="Contact">
      <TextInput
        label="Phone"
        description="Format: (555) 555-5555"
        isDisabled={isDisabled}
        {...mask.inputProps}
      />
      {mask.hiddenInputProps != null && <input {...mask.hiddenInputProps} />}
    </form>
  );
}

describe('formatMaskedValue', () => {
  it('inserts literals and stops at the last filled slot', () => {
    expect(formatMaskedValue('5551234567', PHONE)).toBe('(555) 123-4567');
    expect(formatMaskedValue('555', PHONE)).toBe('(555');
    expect(formatMaskedValue('', PHONE)).toBe('');
  });

  it('clamps a value longer than the pattern', () => {
    expect(formatMaskedValue('555123456789', PHONE)).toBe('(555) 123-4567');
  });
});

describe('useInputMask', () => {
  it('spreads a formatted controlled value and reports raw digits', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: PHONE, value: '5551234567', onChange}),
    );

    expect(result.current.inputProps.value).toBe('(555) 123-4567');
    expect(result.current.inputProps.inputMode).toBe('numeric');

    const event = changeEvent('(555) 123-45678');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
    expect(event.target.value).toBe('(555) 123-4567');
  });

  it('inserts a digit at the start of a full field without reading its literal digit', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: COUNTRY, value: '5551234567', onChange}),
    );

    const event = changeEvent('9(+1) 555 123 4567', 1);
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('9555123456', event);
  });

  it('keeps the caret at an insertion next to an equal digit', async () => {
    const user = userEvent.setup();
    const onReport = vi.fn();
    function MaskedPhone555() {
      const [phone, setPhone] = useState('555123');
      const mask = useInputMask({
        mask: PHONE,
        value: phone,
        onChange: raw => {
          onReport(raw);
          setPhone(raw);
        },
      });
      return <TextInput label="Phone" {...mask.inputProps} />;
    }
    render(<MaskedPhone555 />);
    const field = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Phone',
    });

    // The caret sits before the 1 of "(555) 123".
    await user.click(field);
    field.setSelectionRange(6, 6);
    await user.keyboard('19');

    expect(onReport).toHaveBeenLastCalledWith('55519123');
    expect(field).toHaveValue('(555) 191-23');
  });

  it("reads a pasted formatted value's literal digits as literals", () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: '##-0-##', value: '', onChange}),
    );

    const event = changeEvent('12-0-34', 7, 'insertFromPaste');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('1234', event);
    expect(event.target.value).toBe('12-0-34');
  });

  it('reads a paste that does not follow the pattern digit by digit', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: '##-0-##', value: '', onChange}),
    );

    const event = changeEvent('12034', 5, 'insertFromPaste');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('1203', event);
  });

  it('inserts the literal digit itself at the start of a full field', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: COUNTRY, value: '5551234567', onChange}),
    );

    const event = changeEvent('1(+1) 555 123 4567', 1);
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('1555123456', event);
  });

  it("reads a pasted partial value without the pattern's leading literals", () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: COUNTRY, value: '', onChange}),
    );

    const event = changeEvent('(+1) 555 123', 12, 'insertFromPaste');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('555123', event);
    expect(event.target.value).toBe('(+1) 555 123');
  });

  it('drops a country code pasted at the start of an empty field', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: COUNTRY, value: '', onChange}),
    );

    const event = changeEvent('+1 555', 6, 'insertFromPaste');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('555', event);
    expect(event.target.value).toBe('(+1) 555');
  });

  it('moves the caret across a run of separators that Backspace reaches', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: PHONE, value: '555123', onChange}),
    );

    // The caret sat after ') '; Backspace removed only the space.
    const event = changeEvent('(555)123', 5, 'deleteContentBackward');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('555123', event);
    expect(event.target.value).toBe('(555) 123');
    expect(event.target.selectionStart).toBe(4);
  });

  it('moves the caret across a run of separators that Delete reaches', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: PHONE, value: '555123', onChange}),
    );

    // The caret sat before ') '; Delete removed only the parenthesis.
    const event = changeEvent('(555 123', 4, 'deleteContentForward');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('555123', event);
    expect(event.target.value).toBe('(555) 123');
    expect(event.target.selectionStart).toBe(6);
  });

  it('keeps the digits and moves the caret past a separator that Delete removes', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: PHONE, value: '5551234567', onChange}),
    );

    // The caret sat just before '-'; Delete removed only the separator.
    const event = changeEvent('(555) 1234567', 9, 'deleteContentForward');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
    expect(event.target.value).toBe('(555) 123-4567');
    expect(event.target.selectionStart).toBe(10);
  });

  it('reads a pasted value that carries the country code', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: COUNTRY, value: '', onChange}),
    );

    const event = changeEvent('+1 555 123 4567');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
  });

  it('does not count a literal digit when it is deleted', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: COUNTRY, value: '5551234567', onChange}),
    );

    // Backspace after the literal '1' removes it from the display only.
    const event = changeEvent('(+ ) 555 123 4567', 2);
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
    expect(event.target.value).toBe('(+1) 555 123 4567');
  });

  it('moves the caret before a literal digit that Backspace removes', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: '##-0##', value: '1200', onChange}),
    );

    // The caret sat after the literal '0'; Backspace removed it from the
    // display only, and the next Backspace must reach the digit before it.
    const event = changeEvent('12-00', 3);
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('1200', event);
    expect(event.target.value).toBe('12-000');
    expect(event.target.selectionStart).toBe(2);
  });

  it('keeps the caret after a digit retyped over a selected separator', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: PHONE, value: '555123', onChange}),
    );

    // The selection held ') 1'; typing '1' over it leaves the browser text
    // '(555123' with the same raw value, and the caret stays after the digit.
    const event = changeEvent('(555123', 5, 'insertText');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('555123', event);
    expect(event.target.value).toBe('(555) 123');
    expect(event.target.selectionStart).toBe(7);
  });

  it('keeps a digit typed over a selection that starts on an equal literal digit', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: '##-0##', value: '1200', onChange}),
    );

    // The selection held the literal '0' and the digit after it; typing '0'
    // over it keeps that digit, and the caret stays after the typed digit.
    const event = changeEvent('12-00', 4, 'insertText', '0');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('1200', event);
    expect(event.target.value).toBe('12-000');
    expect(event.target.selectionStart).toBe(5);
  });

  it('keeps a digit composed over a selection that starts on an equal literal digit', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: '##-0##', value: '1200', onChange}),
    );

    // Composing '0' over the literal '0' and the digit after it keeps that
    // digit, as typing it does, and the caret stays after the composed digit.
    const event = changeEvent('12-00', 4, 'insertCompositionText', '0');
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('1200', event);
    expect(event.target.value).toBe('12-000');
    expect(event.target.selectionStart).toBe(5);
  });

  it('keeps a digit dropped before a literal digit as its own digit', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: COUNTRY, value: '5', onChange}),
    );

    // Dropping '5' between the literal '1' and ')' selects the dropped text
    // (3-4); the dropped digit is its own digit, not the literal read again.
    const input = document.createElement('input');
    input.value = '(+15) 5';
    input.setSelectionRange(3, 4);
    const event = {
      target: input,
      nativeEvent: {inputType: 'insertFromDrop', data: null},
    } as unknown as ChangeEvent<HTMLInputElement>;
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('55', event);
    expect(event.target.value).toBe('(+1) 55');
    expect(event.target.selectionStart).toBe(6);
  });

  it('keeps the digits and moves the caret before a separator that Backspace removes', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: PHONE, value: '5551234567', onChange}),
    );

    // The caret sat just after '-'; Backspace removed only the separator.
    const event = changeEvent('(555) 1234567', 9);
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('5551234567', event);
    expect(event.target.value).toBe('(555) 123-4567');
    expect(event.target.selectionStart).toBe(9);
  });

  it('keeps the caret at the edited digit after a mid-value deletion', () => {
    const onChange = vi.fn();
    const {result} = renderHook(() =>
      useInputMask({mask: PHONE, value: '5551234567', onChange}),
    );

    // The first '1' of the exchange is deleted; the caret sits where it was.
    const event = changeEvent('(555) 23-4567', 6);
    act(() => result.current.inputProps.onChange(event.target.value, event));

    expect(onChange).toHaveBeenCalledWith('555234567', event);
    expect(event.target.value).toBe('(555) 234-567');
    expect(event.target.selectionStart).toBe(6);
  });
});

describe('useInputMask on a TextInput', () => {
  it('types a digit after a literal digit as its own digit', async () => {
    const user = userEvent.setup();
    const onReport = vi.fn();
    function MaskedCode() {
      const [code, setCode] = useState('');
      const mask = useInputMask({
        mask: '##-0-##',
        value: code,
        onChange: raw => {
          onReport(raw);
          setCode(raw);
        },
      });
      return <TextInput label="Code" {...mask.inputProps} />;
    }
    render(<MaskedCode />);
    const field = screen.getByRole('textbox', {name: 'Code'});

    await user.type(field, '1203');

    expect(field).toHaveValue('12-0-03');
    expect(onReport).toHaveBeenLastCalledWith('1203');
  });

  it('types a first digit equal to the leading literal digit', async () => {
    const user = userEvent.setup();
    const onReport = vi.fn();
    function MaskedCountry() {
      const [phone, setPhone] = useState('');
      const mask = useInputMask({
        mask: COUNTRY,
        value: phone,
        onChange: raw => {
          onReport(raw);
          setPhone(raw);
        },
      });
      return <TextInput label="Phone" {...mask.inputProps} />;
    }
    render(<MaskedCountry />);
    const field = screen.getByRole('textbox', {name: 'Phone'});

    await user.type(field, '15');

    expect(field).toHaveValue('(+1) 15');
    expect(onReport).toHaveBeenLastCalledWith('15');
  });

  it('types into a pattern with a literal digit between slots', async () => {
    const user = userEvent.setup();
    const onReport = vi.fn();
    function MaskedCode() {
      const [code, setCode] = useState('');
      const mask = useInputMask({
        mask: '##-0-##',
        value: code,
        onChange: raw => {
          onReport(raw);
          setCode(raw);
        },
      });
      return <TextInput label="Code" {...mask.inputProps} />;
    }
    render(<MaskedCode />);
    const field = screen.getByRole('textbox', {name: 'Code'});

    await user.type(field, '1234');

    expect(field).toHaveValue('12-0-34');
    expect(onReport).toHaveBeenLastCalledWith('1234');
  });

  it('formats typed digits and reports raw digits with the change event', async () => {
    const user = userEvent.setup();
    const onReport = vi.fn();
    render(<MaskedPhone onReport={onReport} />);
    const field = screen.getByRole('textbox', {name: 'Phone'});

    await user.type(field, '5551234567');

    expect(field).toHaveValue('(555) 123-4567');
    expect(onReport).toHaveBeenLastCalledWith(
      '5551234567',
      expect.objectContaining({target: field}),
    );
  });

  it('shows the old display with the caret at the end when the parent keeps its old value', async () => {
    const user = userEvent.setup();
    render(<MaskedPhone initial="555" keepsValue={false} />);
    const field = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Phone',
    });

    await user.type(field, '1');

    expect(field).toHaveValue('(555');
    expect(field.selectionStart).toBe('(555'.length);
  });

  it('posts the raw value under the name and nothing under the field', async () => {
    const user = userEvent.setup();
    render(<MaskedPhone htmlName="phone" />);
    const field = screen.getByRole('textbox', {name: 'Phone'});

    await user.type(field, '5551234567');

    const form = screen.getByRole<HTMLFormElement>('form', {name: 'Contact'});
    const data = new FormData(form);
    expect(field).not.toHaveAttribute('name');
    expect(data.getAll('phone')).toEqual(['5551234567']);
    expect([...data.keys()]).toEqual(['phone']);
  });

  it('posts nothing for a disabled field, as a disabled TextInput does', () => {
    render(
      <>
        <MaskedPhone initial="5551234567" htmlName="phone" isDisabled />
        <form aria-label="Plain">
          <TextInput
            label="Plain"
            htmlName="plain"
            value="5551234567"
            onChange={() => {}}
            isDisabled
          />
        </form>
      </>,
    );

    const masked = screen.getByRole<HTMLFormElement>('form', {name: 'Contact'});
    const plain = screen.getByRole<HTMLFormElement>('form', {name: 'Plain'});
    expect([...new FormData(plain).keys()]).toEqual([]);
    expect([...new FormData(masked).keys()]).toEqual([]);
  });

  it('lets a caller inputMode after the spread win', () => {
    function TelPhone() {
      const mask = useInputMask({mask: PHONE, value: '', onChange: () => {}});
      return <TextInput label="Phone" {...mask.inputProps} inputMode="tel" />;
    }
    render(<TelPhone />);

    expect(screen.getByRole('textbox', {name: 'Phone'})).toHaveAttribute(
      'inputmode',
      'tel',
    );
  });

  it('hydrates the server markup of a filled field with no mismatch', () => {
    const errors: unknown[] = [];
    const markup = renderToString(<MaskedPhone initial="5551234567" />);
    expect(markup).toContain('value="(555) 123-4567"');

    const host = document.createElement('div');
    host.innerHTML = markup;
    document.body.appendChild(host);
    act(() => {
      hydrateRoot(host, <MaskedPhone initial="5551234567" />, {
        onRecoverableError: error => errors.push(error),
      });
    });

    expect(errors).toEqual([]);
    expect(host.querySelector('input')).toHaveValue('(555) 123-4567');
    host.remove();
  });
});

describe('useInputMask returned shape', () => {
  it('returns exactly the input props, and hidden input props only with an htmlName', () => {
    const onChange = vi.fn();
    const {result: unnamed} = renderHook(() =>
      useInputMask({mask: PHONE, value: '555', onChange}),
    );
    const {result: named} = renderHook(() =>
      useInputMask({mask: PHONE, value: '555', onChange, htmlName: 'phone'}),
    );

    expect(Object.keys(unnamed.current).sort()).toEqual(['inputProps']);
    expect(Object.keys(unnamed.current.inputProps).sort()).toEqual([
      'inputMode',
      'onChange',
      'value',
    ]);
    expect(unnamed.current.inputProps).not.toHaveProperty('changeAction');
    expect(Object.keys(named.current).sort()).toEqual([
      'hiddenInputProps',
      'inputProps',
    ]);
    expect(named.current.hiddenInputProps).toEqual({
      type: 'hidden',
      name: 'phone',
      value: '555',
    });
    expect(Object.keys(named.current.inputProps).sort()).toEqual([
      'inputMode',
      'onChange',
      'value',
    ]);
  });
});

describe('createInputMask parity with useInputMask', () => {
  const cases: ReadonlyArray<{
    name: string;
    mask: string;
    value: string;
    edit: string;
    caret?: number;
  }> = [
    {
      name: 'a digit typed past the end',
      mask: PHONE,
      value: '5551234567',
      edit: '(555) 123-45678',
    },
    {name: 'typing into an empty field', mask: PHONE, value: '', edit: '5'},
    {
      name: 'a paste with the country code',
      mask: COUNTRY,
      value: '',
      edit: '+1 555 123 4567',
    },
    {
      name: 'a mid-value deletion',
      mask: PHONE,
      value: '5551234567',
      edit: '(555) 23-4567',
      caret: 6,
    },
    {
      name: 'a deleted literal',
      mask: PHONE,
      value: '555123',
      edit: '(555 123',
      caret: 4,
    },
  ];

  it.each(cases)(
    '$name gives the same display, caret and report',
    ({mask, value, edit, caret}) => {
      const hookReport = vi.fn();
      const {result} = renderHook(() =>
        useInputMask({mask, value, onChange: hookReport, htmlName: 'field'}),
      );
      const hookEvent = changeEvent(edit, caret);
      act(() => result.current.inputProps.onChange(edit, hookEvent));

      const plainReport = vi.fn();
      const plain = createInputMask({
        mask,
        value,
        onChange: plainReport,
        htmlName: 'field',
      });
      const input = document.createElement('input');
      input.value = edit;
      if (caret != null) {
        input.setSelectionRange(caret, caret);
      }
      const plainEvent = new Event('input');
      Object.defineProperty(plainEvent, 'target', {value: input});
      plain.inputProps.onChange(plainEvent);

      expect(plain.inputProps.value).toBe(result.current.inputProps.value);
      expect(plain.inputProps.inputMode).toBe(
        result.current.inputProps.inputMode,
      );
      expect(plain.hiddenInputProps).toEqual(result.current.hiddenInputProps);
      expect(input.value).toBe(hookEvent.target.value);
      expect(input.selectionStart).toBe(hookEvent.target.selectionStart);
      expect(plainReport.mock.calls[0][0]).toBe(hookReport.mock.calls[0][0]);
      expect(plainReport.mock.calls[0][1]).toBe(plainEvent);
    },
  );

  it('changes nothing for a digit typed over an equal selected literal digit', () => {
    // React fires no change event when the text stays the same, so the hook
    // reports nothing; the factory hears the native input event and must not
    // enter the digit either.
    const plainReport = vi.fn();
    const plain = createInputMask({
      mask: '(+1) ###',
      value: '5',
      onChange: plainReport,
    });
    const input = document.createElement('input');
    input.value = '(+1) 5';
    input.setSelectionRange(3, 3);
    const plainEvent = new InputEvent('input', {
      inputType: 'insertText',
      data: '1',
    });
    Object.defineProperty(plainEvent, 'target', {value: input});
    plain.inputProps.onChange(plainEvent);

    expect(plainReport).not.toHaveBeenCalled();
    expect(input.value).toBe('(+1) 5');
  });

  it('returns no hidden input props without a name', () => {
    const plain = createInputMask({mask: PHONE, value: '', onChange: () => {}});
    expect(Object.keys(plain).sort()).toEqual(['inputProps']);
  });
});
