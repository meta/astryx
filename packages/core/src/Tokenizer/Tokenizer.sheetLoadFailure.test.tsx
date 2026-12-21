// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file Tokenizer.sheetLoadFailure.test.tsx
 * @input Tokenizer with `presentation="bottom-sheet"` whose sheet module fails
 *   to download (the preload and the first press) and loads on the next press
 * @output Tests that a failed sheet download leaves the page and the field
 *   mounted, closes the field again (the trigger reports collapsed, and no
 *   dialog stays), and that the next press downloads the sheet and opens it
 * @position Core tests; validates Tokenizer.tsx with utils/lazySurface.tsx
 */
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {useState} from 'react';
import {__resetDevWarnings} from '../utils/devWarning';
import type {SearchSource, SearchableItem} from '../Typeahead/types';

const sheetLoad = vi.hoisted(() => ({fail: true, calls: 0}));

vi.mock('./TokenizerBottomSheet', async importOriginal => {
  sheetLoad.calls += 1;
  if (sheetLoad.fail) {
    throw new TypeError(
      'Failed to fetch dynamically imported module: https://example.com/assets/TokenizerBottomSheet-a1b2.js',
    );
  }
  return importOriginal();
});

const {Tokenizer} = await import('./Tokenizer');

const ITEMS: SearchableItem[] = [
  {id: 'design', label: 'Design'},
  {id: 'eng', label: 'Eng'},
];
const source: SearchSource<SearchableItem> = {
  search: q =>
    ITEMS.filter(item => item.label.toLowerCase().includes(q.toLowerCase())),
  bootstrap: () => ITEMS,
};

function Harness() {
  const [value, setValue] = useState<SearchableItem[]>([]);
  return (
    <main>
      <p>Sibling</p>
      <Tokenizer
        label="Tags"
        searchSource={source}
        value={value}
        debounceMs={0}
        onChange={setValue}
        presentation="bottom-sheet"
      />
    </main>
  );
}

const flush = async () => {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
};

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  window.scrollTo = vi.fn();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  __resetDevWarnings();
});

it('closes the field after a failed sheet download, and the next press downloads it again', async () => {
  render(<Harness />);
  // The sheet presentation preloads the sheet at rest; that download fails too.
  await waitFor(() => {
    expect(sheetLoad.calls).toBe(1);
  });
  await flush();
  const trigger = screen.getByRole('button', {name: 'Tags'});
  fireEvent.click(trigger);
  await waitFor(() => {
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
  await flush();
  expect(screen.getByText('Sibling')).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  const failedCalls = sheetLoad.calls;

  // The sheet's real module can take seconds to load under the test transform.
  sheetLoad.fail = false;
  fireEvent.click(trigger);
  expect(
    await screen.findByRole('dialog', {name: 'Tags'}, {timeout: 20_000}),
  ).toBeTruthy();
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(sheetLoad.calls).toBeGreaterThan(failedCalls);
});
