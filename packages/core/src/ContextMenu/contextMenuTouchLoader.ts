// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file contextMenuTouchLoader.ts
 * @input No props: ContextMenu calls `useContextMenuTouchLayer` while its
 *   touch model applies, and `requestContextMenuTouchLayer` at a finger's or
 *   a pen's press on its trigger
 * @output The touch layer once a press has loaded it, `null` until then, and
 *   whether its latest load failed
 * @position Between ContextMenu and its touch layer: loads the layer at the
 *   first press of a finger or a pen on a trigger
 *
 * SYNC: When modified, update /packages/core/src/ContextMenu/ContextMenu.tsx
 */

import {useSyncExternalStore} from 'react';
import {warnOnce} from '../utils/devWarning';
import {createModuleLoader} from '../utils/moduleLoader';
import type {ContextMenuTouchLayer as TouchLayer} from './ContextMenuTouchLayer';

// The touch layer imports the long-press recognizer, which brings the arena
// and the gesture host. These modules stay out of the page's first load. The
// first press of a finger or a pen on a ContextMenu trigger under the touch
// model asks for them, and the page loads them once. As the layer mounts, it
// takes a finger or a pen that landed before the load; its hold counts from
// its own press.

/** What a ContextMenu reads of the page's touch layer. */
export interface ContextMenuTouchLayerState {
  /** The touch layer once it has loaded, else `null`. */
  readonly layer: typeof TouchLayer | null;
  /** Whether the latest load failed. The next touch on a trigger asks again. */
  readonly hasFailed: boolean;
}

const NOT_LOADED: ContextMenuTouchLayerState = {layer: null, hasFailed: false};

let state: ContextMenuTouchLayerState = NOT_LOADED;
let pendingLoad: Promise<void> | null = null;
const listeners = new Set<() => void>();

const layerModule = createModuleLoader(
  async () => import('./ContextMenuTouchLayer'),
);

function getState(): ContextMenuTouchLayerState {
  return state;
}

function getServerState(): ContextMenuTouchLayerState {
  return NOT_LOADED;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish(next: ContextMenuTouchLayerState): void {
  state = next;
  for (const listener of [...listeners]) {
    listener();
  }
}

/**
 * Loads the touch layer, once: a finger's or a pen's press on a trigger calls
 * it, as the intent that asks. A failed load is not kept, so the next press
 * asks again.
 */
export function requestContextMenuTouchLayer(): void {
  if (state.layer != null) {
    return;
  }
  pendingLoad ??= layerModule.load().then(
    loaded => {
      pendingLoad = null;
      publish({layer: loaded.ContextMenuTouchLayer, hasFailed: false});
    },
    (error: unknown) => {
      pendingLoad = null;
      // The next press on a trigger asks again.
      publish({layer: null, hasFailed: true});
      warnOnce(
        'ContextMenu:touch-layer-load',
        'ContextMenu',
        'the touch layer failed to load. Until a later touch loads it, a held finger opens the menu after 500 ms.',
        error,
      );
    },
  );
}

/**
 * The touch layer once a press has loaded it, `null` until then, and whether
 * its latest load failed. Every ContextMenu shares the page's one load. It is
 * `null` on the server and while hydrating, so both renders produce the same
 * markup.
 */
export function useContextMenuTouchLayer(
  isWanted: boolean,
): ContextMenuTouchLayerState {
  const current = useSyncExternalStore(subscribe, getState, getServerState);
  return isWanted ? current : NOT_LOADED;
}

/**
 * Test only: loads the layer at once and hands it to every hook that reads
 * it.
 */
export async function __loadContextMenuTouchLayerForTest(): Promise<void> {
  const loaded = await layerModule.load();
  publish({layer: loaded.ContextMenuTouchLayer, hasFailed: false});
}

/** Test only: drops the loaded layer and any load in flight. */
export function __resetContextMenuTouchLayerForTest(): void {
  pendingLoad = null;
  publish(NOT_LOADED);
}
