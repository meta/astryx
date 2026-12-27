// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Selector.sheetHeldSearchScroll.test.tsx
 * @input Uses vitest, Testing Library, and a searchable Selector with its
 *   bottom-sheet frame held until the test releases it, and a scrollIntoView
 *   stand-in that records each element it scrolls
 * @output Tests that a searchable sheet opened with an arrow key while its
 *   frame loads scrolls its opening option, the selected one, into view when
 *   the list mounts
 * @position Tests; Selector's touch presentation on first open, alongside
 *   Selector.sheetHeldScroll.test.tsx
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';

const frameModule = vi.hoisted(() => {
  let release: () => void = () => {};
  const released = new Promise<void>(resolve => {
    release = resolve;
  });
  let markReady: () => void = () => {};
  const ready = new Promise<void>(resolve => {
    markReady = resolve;
  });
  return {
    released,
    release: () => release(),
    ready,
    markReady: () => markReady(),
  };
});

vi.mock('./SelectorBottomSheetFrame', async importOriginal => {
  await frameModule.released;
  const module = await importOriginal();
  frameModule.markReady();
  return module;
});

import {Selector} from './Selector';

// The frame's first load under the test transform can take seconds on a busy
// machine; load the real module first so that load counts against no wait.
await vi.importActual('./SelectorBottomSheetFrame');

let scrolled: {id: string; options: unknown}[] = [];

beforeEach(() => {
  scrolled = [];
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value(this: HTMLElement, options?: unknown) {
      scrolled.push({id: this.id, options});
    },
  });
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
});

afterEach(() => {
  frameModule.release();
  vi.unstubAllGlobals();
  delete (HTMLElement.prototype as unknown as {scrollIntoView?: unknown})
    .scrollIntoView;
});

describe('searchable Selector sheet opened with an arrow key while its frame loads', () => {
  it('scrolls the selected option into view when the list mounts', async () => {
    render(
      <Selector
        label="Playback speed"
        options={['Default', '0.8x', '1x', '1.25x', '1.5x', '2x', '0.75x']}
        value="0.75x"
        onChange={() => {}}
        hasSearch
        presentation="bottom-sheet"
      />,
    );
    const trigger = screen.getByRole('button', {name: /^Playback speed\b/});
    act(() => {
      trigger.focus();
    });
    // ArrowDown opens on the selected option.
    fireEvent.keyDown(trigger, {key: 'ArrowDown'});
    // Held: the frame has not arrived, so no option is in the document.
    expect(screen.queryByRole('option')).toBeNull();

    await act(async () => {
      frameModule.release();
      await frameModule.ready;
    });
    const search = await screen.findByRole('combobox');
    await vi.waitFor(() =>
      expect(search.getAttribute('aria-activedescendant')).not.toBeNull(),
    );
    const opening = document.getElementById(
      search.getAttribute('aria-activedescendant') ?? '',
    );
    expect(opening).toHaveTextContent('0.75x');
    // The last option sits below the rows a phone's sheet shows, so the list
    // must scroll to it as it mounts.
    await vi.waitFor(() =>
      expect(scrolled).toContainEqual({
        id: opening?.id,
        options: {block: 'nearest'},
      }),
    );
  });
});
