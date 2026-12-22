// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useEditorFocusAndDrag.ts
 * @input A Lexical editor
 * @output Exports useEditorFocusAndDrag: whether focus is in the editor's
 *   frame, whether a pointer is dragging a selection in its text, and a
 *   token for the current stay of focus in the frame
 * @position Internal to RichText, for chrome that shows beside the editable
 *   text (RichTextEditorLinkPopoverPlugin, the selection format bar). The
 *   frame is the positioned element around the content editable, which also
 *   holds that chrome, so focus in the chrome counts as focus in the editor.
 *   It reads the page's focus and pointer state as an external store
 *   (`useSyncExternalStore`); the listeners attach through
 *   `registerRootListener` while a component subscribes.
 */

import {useMemo, useSyncExternalStore} from 'react';
import type {LexicalEditor} from 'lexical';

export interface EditorFocusAndDrag {
  /** Whether focus is in the editable text or the chrome beside it. */
  readonly isFocusWithin: boolean;
  /** Whether a pointer pressed in the editable text and is still down. */
  readonly isDragging: boolean;
  /**
   * A new object each time focus enters the frame, null while it is outside.
   * Work that starts while focus is in the frame keeps it, and ends when
   * focus has left, even after focus comes back.
   */
  readonly focusEntry: object | null;
}

const OUTSIDE: EditorFocusAndDrag = {
  isFocusWithin: false,
  isDragging: false,
  focusEntry: null,
};

interface FocusAndDragStore {
  readonly subscribe: (notify: () => void) => () => void;
  readonly getSnapshot: () => EditorFocusAndDrag;
}

function createFocusAndDragStore(editor: LexicalEditor): FocusAndDragStore {
  let snapshot = OUTSIDE;
  const listeners = new Set<() => void>();
  const write = (isFocusWithin: boolean, isDragging: boolean) => {
    if (
      isFocusWithin === snapshot.isFocusWithin &&
      isDragging === snapshot.isDragging
    ) {
      return;
    }
    snapshot = {
      isFocusWithin,
      isDragging,
      focusEntry: !isFocusWithin ? null : (snapshot.focusEntry ?? {}),
    };
    for (const notify of listeners) {
      notify();
    }
  };
  const watch = (root: HTMLElement) => {
    const frame = root.parentElement ?? root;
    const onFocusIn = () => write(true, snapshot.isDragging);
    // Where focus is going, not where it is: mid-move it is on the body.
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;
      write(next instanceof Node && frame.contains(next), snapshot.isDragging);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button === 0) {
        write(snapshot.isFocusWithin, true);
      }
    };
    const onPointerEnd = () => write(snapshot.isFocusWithin, false);
    frame.addEventListener('focusin', onFocusIn);
    frame.addEventListener('focusout', onFocusOut);
    root.addEventListener('pointerdown', onPointerDown);
    const view = root.ownerDocument.defaultView ?? window;
    view.addEventListener('pointerup', onPointerEnd);
    view.addEventListener('pointercancel', onPointerEnd);
    // Focus may already be in the editor as the listeners attach.
    const active = frame.ownerDocument.activeElement;
    write(active != null && frame.contains(active), false);
    return () => {
      frame.removeEventListener('focusin', onFocusIn);
      frame.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('pointerdown', onPointerDown);
      view.removeEventListener('pointerup', onPointerEnd);
      view.removeEventListener('pointercancel', onPointerEnd);
    };
  };
  let stop: (() => void) | null = null;
  return {
    subscribe: notify => {
      listeners.add(notify);
      if (stop == null) {
        let unwatch: (() => void) | null = null;
        const unregister = editor.registerRootListener(root => {
          unwatch?.();
          unwatch = root == null ? null : watch(root);
          if (root == null) {
            write(false, false);
          }
        });
        stop = () => {
          unregister();
          unwatch?.();
        };
      }
      return () => {
        listeners.delete(notify);
        if (listeners.size === 0) {
          stop?.();
          stop = null;
          snapshot = OUTSIDE;
        }
      };
    },
    getSnapshot: () => snapshot,
  };
}

const getServerSnapshot = () => OUTSIDE;

/**
 * Whether focus is in the editor's frame, whether a primary press is
 * dragging in its editable root, and the current focus stay's token.
 */
export function useEditorFocusAndDrag(
  editor: LexicalEditor,
): EditorFocusAndDrag {
  const store = useMemo(() => createFocusAndDragStore(editor), [editor]);
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    getServerSnapshot,
  );
}
