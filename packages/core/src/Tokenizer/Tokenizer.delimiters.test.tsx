// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tokenizer.delimiters.test.tsx
 * @input Uses vitest, @testing-library/react, user-event, Tokenizer
 * @output Tests for Tokenizer's `delimiters`: typed and pasted splits
 * @position Testing; validates Tokenizer.tsx's typed and pasted splits
 */

import {describe, it, expect, vi, beforeAll, afterEach} from 'vitest';
import {render, screen, fireEvent, act, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {Tokenizer, type TokenizerChange} from './Tokenizer';
import {__resetLiveRegionsForTest} from '../hooks/useAnnounce';
import type {SearchSource, SearchableItem} from '../Typeahead/types';

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  globalThis.ResizeObserver = MockResizeObserver;
  HTMLElement.prototype.showPopover = vi.fn();
  HTMLElement.prototype.hidePopover = vi.fn();
});

afterEach(() => {
  __resetLiveRegionsForTest();
});

const emptySource: SearchSource = {search: () => [], bootstrap: () => []};
const NO_TOKENS: SearchableItem[] = [];

type Change = TokenizerChange<SearchableItem>;

function Field({
  initial = NO_TOKENS,
  onChange,
  ...props
}: {
  initial?: SearchableItem[];
  onChange?: (items: SearchableItem[], change: Change) => void;
  delimiters?: ReadonlyArray<string> | RegExp;
  hasCreate?: boolean;
  maxEntries?: number;
  isDisabled?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <Tokenizer
      label="Tags"
      presentation="popover"
      searchSource={emptySource}
      debounceMs={0}
      hasCreate
      value={value}
      onChange={(items, change) => {
        setValue(items);
        onChange?.(items, change);
      }}
      {...props}
    />
  );
}

function input(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('combobox');
}

function paste(text: string) {
  fireEvent.paste(input(), {clipboardData: {getData: () => text}});
}

// Types each character at the caret as a browser does: the value changes,
// the caret moves past it, then an `insertText` input event fires. It writes
// through the native setter, so the field's own write-back stays in place.
function typeText(text: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  for (const data of text) {
    const field = input();
    const caret = field.selectionStart ?? field.value.length;
    setValue?.call(
      field,
      field.value.slice(0, caret) + data + field.value.slice(caret),
    );
    field.setSelectionRange(caret + 1, caret + 1);
    act(() => {
      field.dispatchEvent(
        new InputEvent('input', {bubbles: true, inputType: 'insertText', data}),
      );
    });
  }
}

function compose(text: string) {
  const field = input();
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  const caret = field.selectionStart ?? field.value.length;
  fireEvent.compositionStart(field);
  act(() => {
    setValue?.call(
      field,
      field.value.slice(0, caret) + text + field.value.slice(caret),
    );
    field.setSelectionRange(caret + text.length, caret + text.length);
    field.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        isComposing: true,
        inputType: 'insertCompositionText',
        data: text,
      }),
    );
  });
  act(() => {
    fireEvent.compositionEnd(field, {data: text});
  });
}

// A paste the field leaves to the browser: the input inserts the text with
// its line breaks as spaces, then fires the paste's own input event.
function browserPaste(text: string) {
  let isLeftToBrowser = false;
  act(() => {
    isLeftToBrowser = fireEvent.paste(input(), {
      clipboardData: {getData: () => text},
    });
  });
  if (!isLeftToBrowser) {
    return;
  }
  const field = input();
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  const caret = field.selectionStart ?? field.value.length;
  const flat = text.replace(/\r\n?|\n/g, ' ');
  act(() => {
    setValue?.call(
      field,
      field.value.slice(0, caret) + flat + field.value.slice(caret),
    );
    field.setSelectionRange(caret + flat.length, caret + flat.length);
    field.dispatchEvent(
      new InputEvent('input', {bubbles: true, inputType: 'insertFromPaste'}),
    );
  });
}

function labels(items: SearchableItem[]): string[] {
  return items.map(item => item.label);
}

function politeRegion(): HTMLElement | null {
  return document.querySelector('[data-astryx-live-region="polite"]');
}

describe('Tokenizer delimiters', () => {
  it('creates a token when a comma is typed, and keeps the text after it', async () => {
    const onChange = vi.fn();
    render(<Field delimiters={[',']} onChange={onChange} />);
    typeText('apple,ban');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(labels(onChange.mock.calls[0][0])).toEqual(['apple']);
    expect(onChange.mock.calls[0][1]).toMatchObject({
      type: 'create',
      item: {label: 'apple'},
    });
    expect(input().value).toBe('ban');
  });

  it('splits on a delimiter that a RegExp matches', async () => {
    const onChange = vi.fn();
    render(<Field delimiters={/[;|]/} onChange={onChange} />);
    typeText('red;blue|');
    expect(onChange.mock.calls.map(([items]) => labels(items))).toEqual([
      ['red'],
      ['red', 'blue'],
    ]);
    expect(input().value).toBe('');
  });

  it('makes one token per pasted line, with CR, LF and CRLF line breaks, in one onChange', async () => {
    const onChange = vi.fn();
    render(<Field delimiters={['\r\n', '\n', '\r']} onChange={onChange} />);
    act(() => paste('alpha\rbeta\ngamma\r\ndelta\n'));
    expect(onChange).toHaveBeenCalledTimes(1);
    const [items, change] = onChange.mock.calls[0];
    expect(labels(items)).toEqual(['alpha', 'beta', 'gamma', 'delta']);
    expect(change).toMatchObject({type: 'create', item: {label: 'delta'}});
    expect(labels(change.items)).toEqual(['alpha', 'beta', 'gamma', 'delta']);
    expect(input().value).toBe('');
  });

  it('turns pasted line breaks that are not delimiters into spaces, as the input would', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[',']} onChange={onChange} />);
    act(() => paste('red\ngreen, blue\r\nyellow'));
    expect(labels(onChange.mock.calls[0][0])).toEqual(['red green']);
    expect(input().value).toBe(' blue yellow');
  });

  it('splits a paste once, so a line break that becomes a space is not split again', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[' ']} onChange={onChange} />);
    act(() => paste('a b\nc'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(labels(onChange.mock.calls[0][0])).toEqual(['a']);
    expect(input().value).toBe('b c');
  });

  it('leaves a paste with no delimiter to the input, which joins its lines', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[' ']} onChange={onChange} />);
    act(() => paste('red\ngreen'));
    // The browser inserts the paste, with its line break as a space, and
    // fires the paste's own input event.
    act(() => {
      const field = input();
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set?.call(field, 'red green');
      field.dispatchEvent(
        new InputEvent('input', {bubbles: true, inputType: 'insertFromPaste'}),
      );
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('red green');
  });

  it('splits typed text only at the delimiter just typed, so a pasted remainder stays one value', async () => {
    const onChange = vi.fn();
    render(<Field delimiters={[' ']} onChange={onChange} />);
    act(() => paste('red green\nblue'));
    expect(labels(onChange.mock.calls[0][0])).toEqual(['red']);
    expect(input().value).toBe('green blue');
    // A letter after the remainder splits nothing.
    typeText('x');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input().value).toBe('green bluex');
    // The typed delimiter commits the text before it as one value.
    typeText(' ');
    expect(labels(onChange.mock.calls[1][0])).toEqual(['red', 'green bluex']);
    expect(input().value).toBe('');
  });

  it('makes one token per line of a pasted spreadsheet column', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[',', '\n']} onChange={onChange} />);
    act(() => paste('Acme\r\nGlobex\r\nInitech\r\n'));
    expect(labels(onChange.mock.calls[0][0])).toEqual([
      'Acme',
      'Globex',
      'Initech',
    ]);
    expect(input().value).toBe('');
  });

  it('reads a paste over the selected text, and leaves the text after the last delimiter', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[',']} onChange={onChange} />);
    fireEvent.change(input(), {target: {value: 'keep XX'}});
    input().setSelectionRange(5, 7);
    act(() => paste('one, two'));
    expect(labels(onChange.mock.calls[0][0])).toEqual(['keep one']);
    expect(input().value).toBe(' two');
  });

  it('trims values and skips empty ones and duplicates ignoring case', () => {
    const onChange = vi.fn();
    render(
      <Field
        delimiters={[',']}
        initial={[{id: 'u1', label: 'Apple'}]}
        onChange={onChange}
      />,
    );
    act(() => paste(' apple , ,PEAR,pear, Plum ,'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(labels(onChange.mock.calls[0][0])).toEqual([
      'Apple',
      'PEAR',
      'Plum',
    ]);
  });

  it('drops the tokens past maxEntries', () => {
    const onChange = vi.fn();
    render(
      <Field
        delimiters={[',']}
        maxEntries={3}
        initial={[{id: 'a', label: 'a'}]}
        onChange={onChange}
      />,
    );
    act(() => paste('b,c,d,e,'));
    expect(labels(onChange.mock.calls[0][0])).toEqual(['a', 'b', 'c']);
    expect(input().value).toBe('');
  });

  it('announces one token by its label and several by their count, once per split', async () => {
    render(<Field delimiters={[',']} />);
    act(() => paste('kiwi,'));
    await waitFor(() => {
      expect(politeRegion()?.textContent).toBe('Added kiwi');
    });
    act(() => paste('fig,lime,date,'));
    await waitFor(() => {
      expect(politeRegion()?.textContent).toBe('Added 3 items');
    });
  });

  it('announces a token that a typed delimiter adds', async () => {
    render(<Field delimiters={[',']} />);
    typeText('kiwi,');
    await waitFor(() => {
      expect(politeRegion()?.textContent).toBe('Added kiwi');
    });
  });

  it('skips a value that is already a token id, as Enter does', async () => {
    const onChange = vi.fn();
    render(
      <Field
        delimiters={[',']}
        initial={[{id: 'js', label: 'JavaScript'}]}
        onChange={onChange}
      />,
    );
    typeText('js,');
    expect(onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('');
  });

  it('splits nothing without delimiters or without hasCreate', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const {unmount} = render(<Field onChange={onChange} />);
    await user.type(input(), 'a,b');
    act(() => paste(',c\nd,'));
    expect(onChange).not.toHaveBeenCalled();
    unmount();

    render(<Field delimiters={[',']} hasCreate={false} onChange={onChange} />);
    await user.type(input(), 'a,b');
    expect(onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('a,b');
  });

  it('waits for an input method to finish composing before it splits', () => {
    const onChange = vi.fn();
    render(<Field delimiters={['、']} onChange={onChange} />);
    const field = input();
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!;
    fireEvent.compositionStart(field);
    act(() => {
      setValue.call(field, 'りんご、');
      field.dispatchEvent(
        new InputEvent('input', {bubbles: true, isComposing: true}),
      );
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(field.value).toBe('りんご、');
    act(() => {
      fireEvent.compositionEnd(field, {data: 'りんご、'});
    });
    expect(labels(onChange.mock.calls[0][0])).toEqual(['りんご']);
    expect(field.value).toBe('');
  });

  it('makes a token per value an input method commits', () => {
    const onChange = vi.fn();
    render(<Field delimiters={['、']} onChange={onChange} />);
    compose('りんご、みかん、');
    expect(labels(onChange.mock.calls[0][0])).toEqual(['りんご', 'みかん']);
    expect(input().value).toBe('');
  });

  it('splits a composed list, then a typed delimiter commits only the text after it', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[',']} onChange={onChange} />);
    compose('apple,banana');
    expect(labels(onChange.mock.calls[0][0])).toEqual(['apple']);
    expect(input().value).toBe('banana');
    typeText(',');
    expect(labels(onChange.mock.calls[1][0])).toEqual(['apple', 'banana']);
  });

  it('leaves text an earlier paste joined alone when another paste follows', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[' ']} onChange={onChange} />);
    browserPaste('red\ngreen');
    browserPaste('blue');
    expect(onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('red greenblue');
  });

  it('splits typed text on a one-character delimiter only; a longer one splits a paste', () => {
    const onChange = vi.fn();
    render(<Field delimiters={/, /} onChange={onChange} />);
    typeText('red, green');
    expect(onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('red, green');
    act(() => {
      input().setSelectionRange(0, input().value.length);
    });
    act(() => paste('red, green, '));
    expect(labels(onChange.mock.calls[0][0])).toEqual(['red', 'green']);
  });

  it('leaves dropped text alone when a key follows it', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[',', ', ']} onChange={onChange} />);
    const field = input();
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set?.call(field, 'red,');
      field.setSelectionRange(4, 4);
      field.dispatchEvent(
        new InputEvent('input', {bubbles: true, inputType: 'insertFromDrop'}),
      );
    });
    typeText('x');
    expect(onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('red,x');
  });

  it('splits nothing in a disabled field', () => {
    const onChange = vi.fn();
    render(<Field delimiters={[',']} isDisabled onChange={onChange} />);
    act(() => paste('a,b,'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
