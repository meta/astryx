// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BaseTypeahead.documentRoot.test.tsx
 * @input Typeahead and Tokenizer rendered with React on the whole document
 * @output One click reopens a dismissed, still-focused field, and a later
 *   click elsewhere leaves it closed
 * @position Colocated verification for BaseTypeahead under a document root,
 *   as a Next.js App Router page renders
 */

import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {useState, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, describe, expect, it} from 'vitest';
import {Typeahead} from './Typeahead';
import {Tokenizer} from '../Tokenizer/Tokenizer';
import type {SearchSource, SearchableItem} from './types';

const fruits: SearchableItem[] = [
  {id: 'apple', label: 'Apple'},
  {id: 'banana', label: 'Banana'},
];
const source: SearchSource<SearchableItem> = {
  search: query =>
    fruits.filter(fruit =>
      fruit.label.toLowerCase().includes(query.toLowerCase()),
    ),
  bootstrap: () => fruits,
};

function TypeaheadField() {
  const [value, setValue] = useState<SearchableItem | null>(null);
  return (
    <Typeahead
      label="Fruit"
      searchSource={source}
      value={value}
      onChange={setValue}
      hasEntriesOnFocus
    />
  );
}

function TokenizerField() {
  const [value, setValue] = useState<SearchableItem[]>([]);
  return (
    <Tokenizer
      label="Fruit"
      searchSource={source}
      value={value}
      onChange={setValue}
      hasEntriesOnFocus
    />
  );
}

let root: Root | null = null;

function renderOnDocument(field: ReactNode) {
  root = createRoot(document);
  act(() => {
    root?.render(
      <html lang="en">
        <head />
        <body>
          {field}
          <button type="button">Elsewhere</button>
        </body>
      </html>,
    );
  });
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

function press(target: HTMLElement) {
  fireEvent.pointerDown(target);
  fireEvent.mouseDown(target);
  fireEvent.pointerUp(target);
  fireEvent.mouseUp(target);
  fireEvent.click(target);
}

const nextFrame = async () =>
  act(
    async () =>
      new Promise<void>(resolve => requestAnimationFrame(() => resolve())),
  );

describe.each([
  ['Typeahead', <TypeaheadField key="field" />],
  ['Tokenizer', <TokenizerField key="field" />],
])('%s with React on the document root', (_name, field) => {
  it('reopens on one click after Escape, and a later click elsewhere leaves it closed', async () => {
    renderOnDocument(field);
    const input = screen.getByRole('combobox', {name: 'Fruit'});

    act(() => input.focus());
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));
    fireEvent.keyDown(input, {key: 'Escape'});
    expect(input).toHaveAttribute('aria-expanded', 'false');

    press(input);
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));

    fireEvent.keyDown(input, {key: 'Escape'});
    expect(input).toHaveAttribute('aria-expanded', 'false');
    press(screen.getByRole('button', {name: 'Elsewhere'}));
    await nextFrame();
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });
});
