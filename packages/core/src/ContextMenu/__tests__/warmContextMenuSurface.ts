// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file warmContextMenuSurface.ts
 * @input lazyContextMenuSurface
 * @output Exports warmContextMenuSurface, a test helper that loads
 *   ContextMenu's menu surface once
 * @position Test-only helper for suites that open a ContextMenu
 *
 * ContextMenu loads its menu at the trigger's first intent, so a cold first
 * open shows the menu a tick later. Loading it up front lets every open in a
 * suite show the menu at once. Call it from `beforeAll`.
 * ContextMenu.surfaceLoading.test.tsx covers the open before the load.
 */

import {contextMenuSurface} from '../lazyContextMenuSurface';

export async function warmContextMenuSurface(): Promise<void> {
  await contextMenuSurface.load();
}
