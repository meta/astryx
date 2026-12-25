// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file lazyContextMenuSurface.ts
 * @input createModuleLoader and the ContextMenuSurface module
 * @output Exports `contextMenuSurface`, the one shared load of ContextMenu's
 *   menu surface, `loadContextMenuSurface`, which loads it and records a
 *   failure, and `useContextMenuSurfaceFailed`, which reads that record
 * @position Internal to ContextMenu
 *
 * ContextMenu's menu is a layer that is not visible until the menu opens, so
 * its module loads at the trigger's first intent: a mouse or pen that enters
 * it, a press, focus, or an open request. ContextMenu renders the loaded module
 * directly, with no suspended render, and holds an open request made before
 * the module arrives until it does.
 */

import {useSyncExternalStore} from 'react';
import {createModuleLoader} from '../utils/moduleLoader';
import {realmValue, sharedKey} from '../utils/sharedRealm';
import {warnOnce} from '../utils/devWarning';
import type * as SurfaceModule from './ContextMenuSurface';

export const contextMenuSurface = createModuleLoader<typeof SurfaceModule>(
  async () => import('./ContextMenuSurface'),
  {
    onLoadFailure: () =>
      warnOnce(
        'context-menu-surface-load',
        'ContextMenu',
        'The menu did not load. Each right-click or long press shows the browser menu and asks for the menu again.',
      ),
  },
);

// Whether the last load of the menu failed. Every ContextMenu on the page
// reads it. After one failed load, each trigger hands its next press to the
// browser. This includes a trigger whose intent did not start the load.
let hasLoadFailed = false;
const failureListeners = new Set<() => void>();

function subscribeToFailure(listener: () => void): () => void {
  failureListeners.add(listener);
  return () => {
    failureListeners.delete(listener);
  };
}

/**
 * Loads the menu and records whether the load failed. Resolves `true` when
 * the menu module is here.
 */
export async function loadContextMenuSurface(): Promise<boolean> {
  const isLoaded = await contextMenuSurface.tryLoad();
  if (hasLoadFailed === isLoaded) {
    hasLoadFailed = !isLoaded;
    for (const listener of failureListeners) {
      listener();
    }
  }
  return isLoaded;
}

// The open request held for the load, one for the page and shared by every
// copy of the menu's code. A newer request from any trigger replaces it. The
// load then opens only the latest menu. A second right-click on a loaded menu
// closes the first one the same way.
const heldOpen = realmValue(
  sharedKey('context-menu/held-open', 1),
  () => ({request: null as object | null}),
  value => typeof value === 'object' && value != null && 'request' in value,
);

/** Holds `request` as the page's open request until the menu loads. */
export function holdContextMenuOpen(request: object): void {
  heldOpen.request = request;
}

/**
 * Drops the page's held open request: a menu opened at once replaces it, as
 * any later request does.
 */
export function dropHeldContextMenuOpen(): void {
  heldOpen.request = null;
}

/**
 * Takes `request` if it is still the held one. Returns false when a newer
 * request replaced it.
 */
export function takeHeldContextMenuOpen(request: object): boolean {
  if (heldOpen.request !== request) {
    return false;
  }
  heldOpen.request = null;
  return true;
}

/** Whether the last load of the menu failed, for every trigger on the page. */
export function useContextMenuSurfaceFailed(): boolean {
  return useSyncExternalStore(
    subscribeToFailure,
    () => hasLoadFailed,
    () => false,
  );
}
