// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuSheetFirstOpen.test.tsx
 * @input vitest (jsdom), Testing Library, DropdownMenu, module mocks that
 *   count each request for the lazily loaded sheet modules
 * @output Checks that a bottom-sheet DropdownMenu requests its sheet and rows
 *   at the trigger's first intent, never at rest: a mouse entering the
 *   trigger, a finger's pointer down, or focus. So the first open after that
 *   intent renders the actions in the same commit. Each case loads a new copy
 *   of DropdownMenu, so the cases pass in any order. It waits on the loads,
 *   never on a clock.
 * @position Testing for DropdownMenu.tsx and lazyMenuBottomSheet.ts
 */

import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, expect, it, vi} from 'vitest';
import type * as DropdownMenuModule from './DropdownMenu';

const requests = vi.hoisted(() => ({sheet: 0, rows: 0}));

let DropdownMenu: typeof DropdownMenuModule.DropdownMenu;

beforeEach(async () => {
  requests.sheet = 0;
  requests.rows = 0;
  vi.resetModules();
  vi.doMock('./MenuBottomSheet', async importOriginal => {
    requests.sheet += 1;
    return importOriginal();
  });
  vi.doMock('./MenuBottomSheetActionList', async importOriginal => {
    requests.rows += 1;
    return importOriginal();
  });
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

/** Waits for one request of each module, without importing either. */
async function expectBothRequested() {
  await vi.waitFor(
    () => {
      expect(requests).toEqual({sheet: 1, rows: 1});
    },
    {timeout: 30_000},
  );
}

/** Lets every load and lazy resolution that is ready run. */
async function settle() {
  await act(async () => {
    await Promise.all([
      import('./MenuBottomSheet'),
      import('./MenuBottomSheetActionList'),
    ]);
    // A task boundary, not a wait: what the loads let through runs in
    // microtasks, and they have all run once the next task starts.
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

it('requests neither the sheet nor its rows at rest', async () => {
  renderMenu();
  await nextTask();
  expect(requests).toEqual({sheet: 0, rows: 0});
  expect(document.querySelector('dialog')).toBeNull();
});

it('requests them when a mouse enters the trigger, so the first open renders the actions in the same commit', async () => {
  const trigger = renderMenu();
  fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
  await expectBothRequested();
  await settle();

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

  fireEvent.pointerDown(trigger, {pointerType: 'touch'});
  await expectBothRequested();
});

it('requests them when the trigger takes focus, so Enter opens the actions', async () => {
  const trigger = renderMenu();
  act(() => {
    trigger.focus();
  });
  await expectBothRequested();
  await settle();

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
  fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
  await expectBothRequested();
});
