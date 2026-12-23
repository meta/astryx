// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useContextMenu.sheetLoadFailure.test.tsx
 * @input useContextMenu with a bottom-sheet menu whose sheet module fails to
 *   import
 * @output Tests that the hook reports `isSheetUnavailable` as ContextMenu
 *   reads it: false at rest, true once the sheet fails to load
 * @position Core tests; validates useContextMenu.tsx with
 *   DropdownMenu/lazyMenuBottomSheet.ts
 */

import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {cleanup, render, screen, waitFor} from '@testing-library/react';
import type * as UseContextMenuModule from './useContextMenu';

const sheetImport = vi.hoisted(() => ({fail: true}));

vi.mock('../DropdownMenu/MenuBottomSheet', async importOriginal => {
  if (sheetImport.fail) {
    throw new TypeError('Failed to fetch dynamically imported module');
  }
  return importOriginal();
});

let useContextMenu: typeof UseContextMenuModule.useContextMenu;

beforeEach(async () => {
  vi.resetModules();
  ({useContextMenu} = await import('./useContextMenu'));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function SheetRow() {
  const menu = useContextMenu({
    presentation: 'bottom-sheet',
    label: 'Row actions',
    menuContent: <button type="button">Custom action</button>,
  });
  return (
    <div {...menu.triggerProps} data-testid="row">
      {menu.isSheetUnavailable ? 'browser menu next' : 'sheet menu'}
      {menu.anchor}
      {menu.menu}
    </div>
  );
}

it('reports isSheetUnavailable once the sheet fails to load', async () => {
  render(<SheetRow />);
  expect(screen.getByTestId('row').textContent).toContain('sheet menu');
  await waitFor(
    () => {
      expect(screen.getByTestId('row').textContent).toContain(
        'browser menu next',
      );
    },
    {timeout: 20_000},
  );
});
