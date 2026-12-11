// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file MultiSelector.sheetLoad.test.tsx
 * @input Uses vitest, Testing Library, and MultiSelector with the shared
 *   bottom-sheet frame held until the test releases it, counting each request
 *   for it
 * @output Tests that a caller's renderTrigger control starts the sheet's load
 *   on a pointer down and on a mouse entering it, each on its own, that a
 *   held open stays collapsed and names no listbox or option until the sheet
 *   renders them, that the highlight keys and a typed letter leave it at the
 *   opening option, and that a sheet trigger names the listbox only while the
 *   sheet is open
 * @position Tests; MultiSelector's touch presentation, alongside
 *   MultiSelector.test.tsx
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import type * as SheetModule from '../Selector/SelectorBottomSheet';
import type * as MultiSelectorModule from './MultiSelector';

// Each test gets a frame that no test has loaded yet: `reset` makes a new
// held load, and `beforeEach` registers the held frame and imports a new copy
// of MultiSelector, whose loader requests the frame again.
const frameModule = {
  requests: 0,
  released: Promise.resolve(),
  release: () => {},
  ready: Promise.resolve(),
  markReady: () => {},
  reset() {
    frameModule.requests = 0;
    frameModule.released = new Promise<void>(resolve => {
      frameModule.release = resolve;
    });
    frameModule.ready = new Promise<void>(resolve => {
      frameModule.markReady = resolve;
    });
  },
};

let loadSelectorBottomSheet: (typeof SheetModule)['loadSelectorBottomSheet'];
let MultiSelector: typeof MultiSelectorModule.MultiSelector;

await vi.importActual('../Selector/SelectorBottomSheetFrame');

beforeEach(async () => {
  frameModule.reset();
  vi.resetModules();
  // Counts each load the trigger's intents start, whether or not the frame
  // has loaded already.
  vi.doMock('../Selector/SelectorBottomSheet', async importOriginal => {
    const actual = await importOriginal<typeof SheetModule>();
    return {
      ...actual,
      loadSelectorBottomSheet: vi.fn(actual.loadSelectorBottomSheet),
    };
  });
  vi.doMock('../Selector/SelectorBottomSheetFrame', async importOriginal => {
    // This case's hold: a load that ends late cannot mark a later case ready.
    const {released, markReady} = frameModule;
    frameModule.requests += 1;
    await released;
    const module = await importOriginal();
    markReady();
    return module;
  });
  ({loadSelectorBottomSheet} = await import('../Selector/SelectorBottomSheet'));
  ({MultiSelector} = await import('./MultiSelector'));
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

afterEach(async () => {
  // Settle this case's load, so it cannot end inside the next case.
  await act(async () => {
    frameModule.release();
    await loadSelectorBottomSheet();
  });
  vi.unstubAllGlobals();
});

function renderWithTrigger() {
  render(
    <MultiSelector
      label="Labels"
      options={['Bug', 'Feature']}
      value={[]}
      onChange={() => {}}
      presentation="bottom-sheet"
      renderTrigger={props => (
        <button type="button" {...props}>
          Pick labels
        </button>
      )}
    />,
  );
  return screen.getByRole('button', {name: 'Pick labels'});
}

describe('MultiSelector bottom-sheet load', () => {
  it('keeps a held open collapsed, naming nothing, until the sheet renders its listbox', async () => {
    const onChange = vi.fn();
    render(
      <MultiSelector
        label="Labels"
        options={[
          {
            value: 'bug',
            label: 'Bug',
            action: <button type="button">Edit Bug</button>,
          },
          {value: 'feature', label: 'Feature'},
          {value: 'usability', label: 'Usability'},
        ]}
        value={[]}
        onChange={onChange}
        presentation="bottom-sheet"
      />,
    );
    const trigger = screen.getByRole('combobox', {name: 'Labels'});
    act(() => {
      trigger.focus();
    });
    fireEvent.keyDown(trigger, {key: 'ArrowDown'});
    // Held: no listbox is in the document, so the trigger names nothing.
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
    expect(trigger).not.toHaveAttribute('aria-activedescendant');

    // A second press, Enter or Space during the hold keeps the open and
    // toggles nothing.
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, {key: 'Enter'});
    fireEvent.keyDown(trigger, {key: ' '});
    // The keys that move the highlight have no list to move across.
    for (const key of ['ArrowDown', 'End', 'PageDown', 'ArrowUp', 'Home']) {
      fireEvent.keyDown(trigger, {key});
    }
    fireEvent.keyDown(trigger, {key: 'End'});
    // In a grid the inline arrows cannot reach the row's action either.
    fireEvent.keyDown(trigger, {key: 'ArrowRight'});
    fireEvent.keyDown(trigger, {key: 'ArrowRight'});
    // Type-to-select has no list to move across either.
    fireEvent.keyDown(trigger, {key: 'f'});
    expect(onChange).not.toHaveBeenCalled();

    await act(async () => {
      frameModule.release();
      await frameModule.ready;
    });
    await vi.waitFor(() =>
      expect(trigger).toHaveAttribute('aria-expanded', 'true'),
    );
    const listboxId = trigger.getAttribute('aria-controls');
    expect(document.getElementById(listboxId ?? '')).toHaveAttribute(
      'role',
      'grid',
    );
    // The sheet opens on the opening row, not where the keys or the typed
    // letter would have taken the highlight, and not on its action cell.
    const active = document.getElementById(
      trigger.getAttribute('aria-activedescendant') ?? '',
    );
    expect(active).toHaveAttribute('role', 'row');
    expect(active).toHaveTextContent('Bug');
    expect(screen.getAllByRole('dialog', {hidden: true})).toHaveLength(1);
    expect(onChange).not.toHaveBeenCalled();

    // The held letter is not kept for the next search: `u` alone finds
    // Usability, where `fu` would have found nothing.
    fireEvent.keyDown(trigger, {key: 'u'});
    expect(
      document.getElementById(
        trigger.getAttribute('aria-activedescendant') ?? '',
      ),
    ).toHaveTextContent('Usability');
  });

  it("starts the load on a pointer down on a caller's control", () => {
    const opener = renderWithTrigger();
    fireEvent.pointerDown(opener, {pointerType: 'touch'});
    expect(loadSelectorBottomSheet).toHaveBeenCalledTimes(1);
  });

  it("starts the load when a mouse enters a caller's control, not when a finger does", () => {
    const opener = renderWithTrigger();
    fireEvent.pointerEnter(opener, {pointerType: 'touch'});
    expect(loadSelectorBottomSheet).not.toHaveBeenCalled();
    fireEvent.pointerEnter(opener, {pointerType: 'mouse'});
    expect(loadSelectorBottomSheet).toHaveBeenCalledTimes(1);
  });

  it('names the listbox only while the sheet is open', async () => {
    const opener = renderWithTrigger();
    expect(opener).not.toHaveAttribute('aria-controls');
    fireEvent.pointerEnter(opener, {pointerType: 'mouse'});
    await act(async () => {
      frameModule.release();
      await frameModule.ready;
    });
    // Loaded but closed: the closed-state ARIA has not changed.
    expect(opener).not.toHaveAttribute('aria-controls');

    fireEvent.click(opener);
    await vi.waitFor(() =>
      expect(opener.getAttribute('aria-controls')).not.toBeNull(),
    );
    expect(
      document.getElementById(opener.getAttribute('aria-controls')!),
    ).toHaveAttribute('role', 'listbox');
  });
});
