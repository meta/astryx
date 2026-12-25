// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useReorderModeHintLayer.ts
 * @input The handle of the item in reorder mode, and the end of the mode
 * @output `useReorderModeHintLayer`: reorder mode's hint layer. It shows
 *   anchored to the handle while an item is in the mode. An Escape that
 *   reaches the shared dismissal stack ends the mode
 * @position Used by ReorderModeHint.tsx, whose content ref anchors the hint
 */

import {useCallback, useRef} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';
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
  onHintElement?: (element: HTMLElement | null) => void,
): ReorderModeHintLayer {
  const layer = useLayer({mode: 'context'});
  const hintRef = useRef<HTMLElement | null>(null);
  const onHint = useCommittedRef(onHintElement);
  const {ref, show, hide} = layer;
  // The content mounts with the mode. useLayer also accepts a show before
  // the popover's own ref attaches and replays it at that attachment.
  const setHintElement = useCallback(
    (element: HTMLElement | null) => {
      hintRef.current = element;
      onHint.current?.(element);
      if (element != null && target != null) {
        ref(target);
        show();
      } else {
        hide();
        ref(null);
      }
    },
    [target, ref, show, hide, onHint],
  );
  // The shared dismissal stack. While the hint is up, an Escape that reaches
  // the stack, with the focus in the hint, ends reorder mode. A layer below
  // it, such as a Dialog, stays open. The handle claims its own Escape first.
  useLayerDismissal({
    isActive: target != null,
    onDismiss: onDone,
    getContainer: () => hintRef.current,
  });
  return {layer, setHintElement};
}
