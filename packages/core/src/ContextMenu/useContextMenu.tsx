// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useContextMenu.tsx
 * @input ContextMenu's menu options: `items` or `menuContent`, `label`,
 *   `isDisabled`, `onOpenChange`, `presentation` and the menu's size and
 *   styles
 * @output useContextMenu: ContextMenu's engine, returning the trigger's
 *   props, the anchor that goes inside the trigger, the menu, its open state,
 *   and open() and close()
 * @position Public hook, exported from the hooks and ContextMenu entry
 *   points. ContextMenu renders what it returns; a caller puts the same
 *   pieces on its own element, and its menu content renders in its own tree
 */

import {
  useContextMenuEngine,
  type UseContextMenuOptions,
  type UseContextMenuResult,
} from './ContextMenu';

export type {UseContextMenuOptions, UseContextMenuResult};

/**
 * ContextMenu's behavior on an element you render: spread `triggerProps` on
 * it, render `anchor` as its direct child, and render `menu` in the same
 * tree. The menu opens on that element's right click, Shift+F10, context-menu
 * key or long press, exactly as ContextMenu's does.
 */
export function useContextMenu(
  options: UseContextMenuOptions,
): UseContextMenuResult {
  const {isSheetUnavailable: _, ...result} = useContextMenuEngine(options);
  return result;
}
