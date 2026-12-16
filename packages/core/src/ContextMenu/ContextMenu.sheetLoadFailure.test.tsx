// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ContextMenu.sheetLoadFailure.test.tsx
 * @input A bottom-sheet ContextMenu whose sheet module fails to import, beside
 *   a sibling, with a spy on its open-state callback
 * @output Tests that the failed import keeps the page, reports no close for a
 *   sheet that never opened, gives the next right-click to the browser's own
 *   menu even after a tap or a slow scroll, and that the right-click after it
 *   asks for the sheet again and opens it once the import succeeds; and that a
 *   held touch opens no sheet and ends the hand-off as it lifts, and that a
 *   right-click during a held touch opens no sheet beside the browser's menu
 * @position Core tests; validates ContextMenu.tsx with
 *   DropdownMenu/lazyMenuBottomSheet.ts and utils/lazySurface.ts
 */

import {afterEach, beforeAll, beforeEach, expect, it, vi} from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {__resetDevWarnings} from '../utils/devWarning';
import type * as ContextMenuModule from './ContextMenu';

const sheetImport = vi.hoisted(() => ({fail: true, calls: 0}));

vi.mock('../DropdownMenu/MenuBottomSheet', async importOriginal => {
  sheetImport.calls += 1;
  if (sheetImport.fail) {
    throw new TypeError('Failed to fetch dynamically imported module');
  }
  return importOriginal();
});

const settle = async () => {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 50));
  });
};

let ContextMenu: typeof ContextMenuModule.ContextMenu;

// Transform the menu's module graph once, so each test's fresh registry
// evaluates it without the cold transform.
beforeAll(async () => {
  await import('./ContextMenuSurface');
}, 60000);

beforeEach(async () => {
  // A fresh module per test, so each test starts with a sheet that fails.
  vi.resetModules();
  sheetImport.fail = true;
  ({ContextMenu} = await import('./ContextMenu'));
  (await import('../utils/devWarning')).__resetDevWarnings();
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  __resetDevWarnings();
});

it('leaves a held touch to the browser, and ends the hand-off as it lifts', async () => {
  render(
    <ContextMenu
      presentation="bottom-sheet"
      label="Row actions"
      menuContent={<button type="button">Custom action</button>}>
      <div>Right-click me</div>
    </ContextMenu>,
  );
  await waitFor(
    () => {
      expect(console.warn).toHaveBeenCalled();
    },
    {timeout: 20_000},
  );
  const trigger = screen.getByText('Right-click me');
  // The trigger's class while the browser may show its callout.
  const handedClass = trigger.parentElement!.className;
  // The browser's long press: Core's own long press is off, so no sheet, and
  // the callout stays allowed until the finger lifts.
  // It drifts 8 px on each axis: Core's long-press tolerance still counts it.
  fireEvent.touchStart(trigger, {touches: [{clientX: 5, clientY: 5}]});
  fireEvent.touchMove(trigger, {touches: [{clientX: 13, clientY: 13}]});
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 650));
  });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(trigger.parentElement!.className).toBe(handedClass);
  fireEvent.touchEnd(trigger, {changedTouches: [{clientX: 13, clientY: 13}]});
  await settle();
  expect(trigger.parentElement!.className).not.toBe(handedClass);
  // The hand-off is spent: Core takes the next right-click again.
  expect(fireEvent.contextMenu(trigger)).toBe(false);
});

it('opens no sheet when the browser right-click lands during a held touch', async () => {
  const onOpenChange = vi.fn<(isOpen: boolean) => void>();
  render(
    <ContextMenu
      presentation="bottom-sheet"
      label="Row actions"
      onOpenChange={onOpenChange}
      menuContent={<button type="button">Custom action</button>}>
      <div>Right-click me</div>
    </ContextMenu>,
  );
  await waitFor(
    () => {
      expect(console.warn).toHaveBeenCalled();
    },
    {timeout: 20_000},
  );
  const trigger = screen.getByText('Right-click me');
  sheetImport.fail = false;
  // Chromium sends `contextmenu` while the finger is still down.
  fireEvent.touchStart(trigger, {touches: [{clientX: 5, clientY: 5}]});
  expect(fireEvent.contextMenu(trigger)).toBe(true);
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 650));
  });
  fireEvent.touchEnd(trigger, {changedTouches: [{clientX: 5, clientY: 5}]});
  await settle();
  // Core never opened its sheet on that press.
  expect(onOpenChange).not.toHaveBeenCalledWith(true);
});

it('gives the next right-click to the browser after a failed sheet import, then asks again', async () => {
  const onOpenChange = vi.fn<(isOpen: boolean) => void>();
  render(
    <main>
      <p>Sibling</p>
      <ContextMenu
        presentation="bottom-sheet"
        label="Row actions"
        onOpenChange={onOpenChange}
        menuContent={<button type="button">Custom action</button>}>
        <div>Right-click me</div>
      </ContextMenu>
    </main>,
  );
  // The closed sheet renders after mount; its import fails under the test
  // transform within a few seconds.
  await waitFor(
    () => {
      expect(console.warn).toHaveBeenCalled();
    },
    {timeout: 20_000},
  );
  expect(screen.getByText('Sibling')).toBeTruthy();
  expect(onOpenChange).not.toHaveBeenCalled();

  const trigger = screen.getByText('Right-click me');
  // A tap keeps the hand-off: only a long press uses it.
  fireEvent.touchStart(trigger, {touches: [{clientX: 5, clientY: 5}]});
  fireEvent.touchEnd(trigger, {changedTouches: [{clientX: 5, clientY: 5}]});
  await settle();
  // So does a slow scroll that starts on the trigger: it moves too far to be
  // a long press, however long it lasts.
  fireEvent.touchStart(trigger, {touches: [{clientX: 5, clientY: 5}]});
  fireEvent.touchMove(trigger, {touches: [{clientX: 5, clientY: 45}]});
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 650));
  });
  fireEvent.touchEnd(trigger, {changedTouches: [{clientX: 5, clientY: 45}]});
  await settle();
  // fireEvent returns false when a handler prevented the default.
  expect(fireEvent.contextMenu(trigger)).toBe(true);
  await settle();
  expect(screen.queryByRole('dialog')).toBeNull();

  const failedCalls = sheetImport.calls;
  sheetImport.fail = false;
  expect(fireEvent.contextMenu(trigger)).toBe(false);
  expect(await screen.findByRole('dialog', {}, {timeout: 20_000})).toBeTruthy();
  expect(sheetImport.calls).toBeGreaterThan(failedCalls);
});
