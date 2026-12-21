// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file PopoverSheetLoad.test.tsx
 * @input vitest (jsdom), Testing Library, Popover, a module mock that counts
 *   each request for the lazily loaded BottomSheet
 * @output Checks that a bottom-sheet Popover requests its sheet at the
 *   trigger's first intent, never at rest: a mouse entering the trigger, a
 *   finger's pointer down, focus, or an open. Each case loads a new copy of
 *   Popover, so the cases pass in any order. It waits on the load, never on a
 *   clock.
 * @position Testing for Popover.tsx and lazyPopoverBottomSheet.ts
 */

import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, expect, it, vi} from 'vitest';
import type * as PopoverModule from './Popover';
import type * as ButtonModule from '../Button/Button';

const requests = vi.hoisted(() => ({sheet: 0}));

let Popover: typeof PopoverModule.Popover;
let Button: typeof ButtonModule.Button;

beforeEach(async () => {
  requests.sheet = 0;
  vi.resetModules();
  vi.doMock('../BottomSheet/BottomSheet', async importOriginal => {
    requests.sheet += 1;
    return importOriginal();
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
  await nextTask();
  expect(requests.sheet).toBe(1);
});

it('waits for a finger to press: a finger entering the trigger requests nothing, its pointer down does', async () => {
  const trigger = renderPopover();
  fireEvent.pointerEnter(trigger, {pointerType: 'touch'});
  await nextTask();
  expect(requests.sheet).toBe(0);
  fireEvent.pointerDown(trigger, {pointerType: 'touch'});
  await nextTask();
  expect(requests.sheet).toBe(1);
});

it('requests the sheet when the trigger takes focus', async () => {
  const trigger = renderPopover();
  act(() => {
    trigger.focus();
  });
  await nextTask();
  expect(requests.sheet).toBe(1);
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
    {timeout: 30_000},
  );
  expect(requests.sheet).toBe(1);
  expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
});
