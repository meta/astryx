// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file PopoverSheetLoad.test.tsx
 * @input vitest (jsdom), Testing Library, Popover, a module mock that counts
 *   each request for the lazily loaded BottomSheet
 * @output Checks that a bottom-sheet Popover requests its sheet at the
 *   trigger's first intent, never at rest: a mouse entering the trigger, a
 *   finger's pointer down, focus, or an open. Each case loads a new copy of
 *   Popover, so the cases pass in any order, and waits for each case's sheet
 *   loads before the next case starts. It waits on the load, never on a clock.
 * @position Testing for Popover.tsx and lazyPopoverBottomSheet.ts
 */

import {useRef, type RefObject} from 'react';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import type * as PopoverModule from './Popover';
import type * as ButtonModule from '../Button/Button';

const requests = vi.hoisted(() => ({
  sheet: 0,
  loads: [] as Promise<unknown>[],
}));

let Popover: typeof PopoverModule.Popover;
let Button: typeof ButtonModule.Button;

beforeEach(async () => {
  requests.sheet = 0;
  vi.resetModules();
  vi.doMock('../BottomSheet/BottomSheet', async importOriginal => {
    requests.sheet += 1;
    const load = importOriginal();
    requests.loads.push(load);
    return load;
  });
  ({Popover} = await import('./Popover'));
  ({Button} = await import('../Button/Button'));
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

// A case passes as soon as the sheet's module is requested, while the module
// can still be loading. The next case resets the modules and requests it
// again; a load still running from the case before can answer that request
// without the new mock, so the count stays 0. Each case waits for its own
// sheet loads, and then for the module loads Vitest tracks, before it ends.
afterEach(async () => {
  await Promise.allSettled(requests.loads.splice(0));
  await vi.dynamicImportSettled();
});

function renderPopover() {
  render(
    <Popover
      label="Filters"
      presentation="bottom-sheet"
      content={<button type="button">Apply</button>}>
      <Button label="Filter" />
    </Popover>,
  );
  return screen.getByRole('button', {name: 'Filter'});
}

/** Waits for one request of the sheet's module, without importing it. */
async function expectSheetRequested() {
  await vi.waitFor(
    () => {
      expect(requests.sheet).toBe(1);
    },
    {timeout: 25_000},
  );
}

/** Runs everything ready to run: a task boundary, not a wait. */
async function nextTask() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

it('requests no sheet at rest', async () => {
  renderPopover();
  await nextTask();
  expect(requests.sheet).toBe(0);
  expect(document.querySelector('dialog')).toBeNull();
});

it('requests the sheet when a mouse enters the trigger', async () => {
  const trigger = renderPopover();
  fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
  await expectSheetRequested();
});

it('waits for a finger to press: a finger entering the trigger requests nothing, its pointer down does', async () => {
  const trigger = renderPopover();
  fireEvent.pointerEnter(trigger, {pointerType: 'touch'});
  await nextTask();
  expect(requests.sheet).toBe(0);
  fireEvent.pointerDown(trigger, {pointerType: 'touch'});
  await expectSheetRequested();
});

it('requests the sheet when the trigger takes focus', async () => {
  const trigger = renderPopover();
  act(() => {
    trigger.focus();
  });
  await expectSheetRequested();
});

it('opens the sheet once it loads when the first intent is the open itself', async () => {
  const trigger = renderPopover();
  act(() => {
    fireEvent.click(trigger);
  });
  // A cold load can outlast the default wait on a loaded machine.
  await vi.waitFor(
    () => {
      expect(screen.getByRole('dialog', {name: 'Filters'})).toHaveAttribute(
        'open',
      );
    },
    {timeout: 25_000},
  );
  expect(requests.sheet).toBe(1);
  expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
});

it('requests the sheet when a mouse enters an anchorRef trigger, and none before', async () => {
  function Sibling() {
    const anchorRef = useRef<HTMLButtonElement>(null);
    return (
      <>
        <button type="button" ref={anchorRef}>
          Filter
        </button>
        <Popover
          label="Filters"
          presentation="bottom-sheet"
          anchorRef={anchorRef as RefObject<HTMLElement>}
          content={<button type="button">Apply</button>}
        />
      </>
    );
  }
  render(<Sibling />);
  await nextTask();
  expect(requests.sheet).toBe(0);
  fireEvent.pointerEnter(screen.getByRole('button', {name: 'Filter'}), {
    pointerType: 'mouse',
  });
  await expectSheetRequested();
});

it('keeps a render-prop trigger\u2019s aria-controls naming an element in the document at rest', async () => {
  render(
    <Popover
      label="Filters"
      presentation="bottom-sheet"
      content={<button type="button">Apply</button>}>
      {props => (
        <button type="button" {...props}>
          Filter
        </button>
      )}
    </Popover>,
  );
  const trigger = screen.getByRole('button', {name: 'Filter'});
  const controls = trigger.getAttribute('aria-controls');
  expect(controls).toBeTruthy();
  // The closed sheet mounts once its module loads.
  await vi.waitFor(
    () => {
      expect(document.getElementById(controls!)).not.toBeNull();
    },
    {timeout: 25_000},
  );
});

/** Makes the screen a compact touch screen, or not, and runs idle work on call. */
function stubScreen(isCompactTouch: boolean) {
  const idle: (() => void)[] = [];
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: isCompactTouch,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
    idle.push(callback);
    return idle.length;
  });
  vi.stubGlobal('cancelIdleCallback', () => {});
  return {
    runIdle: () => {
      act(() => {
        idle.splice(0).forEach(callback => callback());
      });
    },
  };
}

it('requests the sheet once the page goes idle on a compact touch screen', async () => {
  const screenStub = stubScreen(true);
  try {
    render(
      <Popover
        label="Filters"
        presentation="adaptive"
        content={<button type="button">Apply</button>}>
        <Button label="Filter" />
      </Popover>,
    );
    await nextTask();
    expect(requests.sheet).toBe(0);
    screenStub.runIdle();
    await expectSheetRequested();
  } finally {
    // Unmount first: the unmount cancels the idle load through the stubs.
    cleanup();
    vi.unstubAllGlobals();
  }
});

it('requests no sheet when the page goes idle on a desktop', async () => {
  const screenStub = stubScreen(false);
  try {
    renderPopover();
    screenStub.runIdle();
    await nextTask();
    expect(requests.sheet).toBe(0);
  } finally {
    // Unmount first: the unmount cancels the idle load through the stubs.
    cleanup();
    vi.unstubAllGlobals();
  }
});

it('waits for the page to load before its idle load on a compact touch screen', async () => {
  const screenStub = stubScreen(true);
  const readyState = vi
    .spyOn(document, 'readyState', 'get')
    .mockReturnValue('loading');
  try {
    render(
      <Popover
        label="Filters"
        presentation="adaptive"
        content={<button type="button">Apply</button>}>
        <Button label="Filter" />
      </Popover>,
    );
    screenStub.runIdle();
    await nextTask();
    expect(requests.sheet).toBe(0);
    readyState.mockReturnValue('complete');
    act(() => {
      window.dispatchEvent(new Event('load'));
    });
    screenStub.runIdle();
    await expectSheetRequested();
  } finally {
    // Unmount first: the unmount cancels the idle load through the stubs.
    cleanup();
    readyState.mockRestore();
    vi.unstubAllGlobals();
  }
});
