// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useReorderModeHintLayer.ts
 * @input The handle of the item in reorder mode, and the end of the mode
 * @output `useReorderModeHintLayer`: reorder mode's hint layer. It shows
 *   anchored to the handle while an item is in the mode. An Escape that
 *   reaches the shared dismissal stack ends the mode
 * @position Used by ReorderModeHint.tsx, so the hint component holds no
 *   Effect
 */

import {useCallback, useRef} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import {useLayer, type ContextLayerReturn} from '../Layer/useLayer';
import {useLayerDismissal} from '../Layer/useLayerDismissal';

/** What `useReorderModeHintLayer` returns. */
export interface ReorderModeHintLayer {
  /** The hint's layer, which renders the hint's content. */
  readonly layer: ContextLayerReturn;
  /** Takes the hint's element, which the dismissal stack reads. */
  readonly setHintElement: (element: HTMLElement | null) => void;
}

/**
 * Shows reorder mode's hint layer anchored to `target`, the handle of the
 * item in the mode. It hides when the mode ends or moves on. While the hint
 * is up, an Escape that reaches the shared dismissal stack calls `onDone`.
 */
export function useReorderModeHintLayer(
  target: HTMLElement | null,
  onDone: () => void,
): ReorderModeHintLayer {
  const layer = useLayer({mode: 'context'});
  // The latest layer handle, for the Effect below, which re-runs only when
  // the mode's item changes.
  const layerRef = useCommittedRef(layer);
  const hintRef = useRef<HTMLElement | null>(null);
  // Effect: synchronizes the hint's popover in the top layer with the item
  // in reorder mode. Not a callback, ref callback or CSS because the session
  // changes the mode outside React, and the popover attaches after its content.
  useIsomorphicLayoutEffect(() => {
    if (target == null) {
      return undefined;
    }
    const shown = layerRef.current;
    shown.ref(target);
    shown.show();
    return () => {
      shown.hide();
      shown.ref(null);
    };
  }, [target]);
  // The shared dismissal stack. While the hint is up, an Escape that reaches
  // the stack, with the focus in the hint, ends reorder mode. A layer below
  // it, such as a Dialog, stays open. The handle claims its own Escape first.
  useLayerDismissal({
    isActive: target != null,
    onDismiss: onDone,
    getContainer: () => hintRef.current,
  });
  const setHintElement = useCallback((element: HTMLElement | null) => {
    hintRef.current = element;
  }, []);
  return {layer, setHintElement};
}
