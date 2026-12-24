// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuSheetFirstOpen.test.tsx
 * @input vitest (jsdom), Testing Library, DropdownMenu, module mocks that
 *   count each request for the lazily loaded sheet modules
 * @output Checks that a bottom-sheet DropdownMenu requests its sheet and rows
 *   at the trigger's first intent or after idle on a compact touch screen,
 *   and never at rest or after idle on a desktop.
 *   After intent, the first open renders the actions in the same commit.
 *   Each case loads a new copy of DropdownMenu and lets its requests finish
 *   before the next case resets the mocks.
 * @position Testing for DropdownMenu.tsx and lazyMenuBottomSheet.ts
 */

import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, expect, it, vi} from 'vitest';
import type * as DropdownMenuModule from './DropdownMenu';

const requests = {sheet: 0, rows: 0};
const pendingLoads: Promise<unknown>[] = [];

let DropdownMenu: typeof DropdownMenuModule.DropdownMenu;

async function recordRequest<T>(
  part: keyof typeof requests,
  load: () => Promise<T>,
): Promise<T> {
  requests[part] += 1;
  const pending = load();
  pendingLoads.push(pending);
  return pending;
}

beforeEach(async () => {
  requests.sheet = 0;
  requests.rows = 0;
  pendingLoads.length = 0;
  vi.resetModules();
  vi.doMock('./MenuBottomSheet', async importOriginal =>
    recordRequest('sheet', importOriginal),
  );
  vi.doMock('./MenuBottomSheetActionList', async importOriginal =>
    recordRequest('rows', importOriginal),
  );
  ({DropdownMenu} = await import('./DropdownMenu'));
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

function renderMenu() {
  render(
    <DropdownMenu
      button={{label: 'Project actions'}}
      presentation="bottom-sheet"
      items={[{label: 'Edit project'}, {label: 'Archive'}]}
    />,
  );
  return screen.getByRole('button', {name: /Project actions/});
}

/** Runs everything ready to run: a task boundary that imports nothing. */
async function nextTask() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

/** Checks the requests the trigger started and drains them before mocks reset. */
async function expectBothRequested(trigger: () => void) {
  // Let React start the lazy render before waiting for the imports it starts.
  await act(async () => {
    trigger();
  });
  await act(async () => {
    await vi.dynamicImportSettled();
    // A mock factory can still be resolving after its module has loaded.
    await Promise.all(pendingLoads);
  });
  expect(requests).toEqual({sheet: 1, rows: 1});
}

it('requests neither the sheet nor its rows at rest', async () => {
  renderMenu();
  await nextTask();
  expect(requests).toEqual({sheet: 0, rows: 0});
  expect(document.querySelector('dialog')).toBeNull();
});

it('requests them when a mouse enters the trigger, so the first open renders the actions in the same commit', async () => {
  const trigger = renderMenu();
  await expectBothRequested(() => {
    fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
  });

  // The rows render in the same commit as the opening: nothing suspends.
  act(() => {
    fireEvent.click(trigger);
  });
  expect(screen.getByRole('button', {name: 'Edit project'})).toBeVisible();
  expect(screen.getByRole('button', {name: 'Archive'})).toBeVisible();
});

it('waits for a finger to press: a finger entering the trigger requests nothing, its pointer down does', async () => {
  const trigger = renderMenu();
  fireEvent.pointerEnter(trigger, {pointerType: 'touch'});
  await nextTask();
  expect(requests).toEqual({sheet: 0, rows: 0});

  await expectBothRequested(() => {
    fireEvent.pointerDown(trigger, {pointerType: 'touch'});
  });
});

it('requests them when the trigger takes focus, so Enter opens the actions', async () => {
  const trigger = renderMenu();
  await expectBothRequested(() => {
    trigger.focus();
  });

  act(() => {
    fireEvent.keyDown(trigger, {key: 'Enter'});
    fireEvent.click(trigger);
  });
  expect(screen.getByRole('button', {name: 'Edit project'})).toBeVisible();
});

it('requests them when a mouse enters a caller-rendered trigger', async () => {
  render(
    <DropdownMenu
      presentation="bottom-sheet"
      renderTrigger={props => (
        <button type="button" {...props}>
          Project actions
        </button>
      )}
      items={[{label: 'Edit project'}, {label: 'Archive'}]}
    />,
  );
  const trigger = screen.getByRole('button', {name: 'Project actions'});
  await nextTask();
  expect(requests).toEqual({sheet: 0, rows: 0});
  await expectBothRequested(() => {
    fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
  });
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

it('requests them once the page goes idle on a compact touch screen', async () => {
  const screenStub = stubScreen(true);
  try {
    render(
      <DropdownMenu
        button={{label: 'Project actions'}}
        presentation="adaptive"
        items={[{label: 'Edit project'}, {label: 'Archive'}]}
      />,
    );
    await nextTask();
    expect(requests).toEqual({sheet: 0, rows: 0});
    await expectBothRequested(screenStub.runIdle);
  } finally {
    // Unmount first: the unmount cancels the idle load through the stubs.
    cleanup();
    vi.unstubAllGlobals();
  }
});

it('requests nothing when the page goes idle on a desktop', async () => {
  const screenStub = stubScreen(false);
  try {
    renderMenu();
    screenStub.runIdle();
    await nextTask();
    expect(requests).toEqual({sheet: 0, rows: 0});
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
      <DropdownMenu
        button={{label: 'Project actions'}}
        presentation="adaptive"
        items={[{label: 'Edit project'}, {label: 'Archive'}]}
      />,
    );
    screenStub.runIdle();
    await nextTask();
    expect(requests).toEqual({sheet: 0, rows: 0});
    readyState.mockReturnValue('complete');
    act(() => {
      window.dispatchEvent(new Event('load'));
    });
    await expectBothRequested(screenStub.runIdle);
  } finally {
    // Unmount first: the unmount cancels the idle load through the stubs.
    cleanup();
    readyState.mockRestore();
    vi.unstubAllGlobals();
  }
});
