// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useEditorFocusAndDrag.ts
 * @input A Lexical editor
 * @output Exports useEditorFocusAndDrag: whether focus is in the editor's
 *   frame, and whether a pointer is dragging a selection in its text
 * @position Internal to RichText, for chrome that shows beside the editable
 *   text (RichTextEditorLinkPopoverPlugin, the selection format bar). The
 *   frame is the positioned element around the content editable, which also
 *   holds that chrome, so focus in the chrome counts as focus in the editor.
 *   The listeners attach through `registerRootListener`; the root element
 *   is never kept in React state.
 */

import {useEffect, useState} from 'react';
import type {LexicalEditor} from 'lexical';

export interface EditorFocusAndDrag {
  /** Whether focus is in the editable text or the chrome beside it. */
  readonly isFocusWithin: boolean;
  /** Whether a pointer pressed in the editable text and is still down. */
  readonly isDragging: boolean;
}

interface FocusAndDragCallbacks {
  readonly onFocusWithin: (isFocusWithin: boolean) => void;
  readonly onDragStart: () => void;
  readonly onDragEnd: () => void;
}

/**
 * Follows focus in the editor's frame and a primary press in its editable
 * root until the returned function detaches the listeners.
 */
function watchFocusAndDrag(
  root: HTMLElement,
  {onFocusWithin, onDragStart, onDragEnd}: FocusAndDragCallbacks,
): () => void {
  const frame = root.parentElement ?? root;
  const onFocusIn = () => onFocusWithin(true);
  // Where focus is going, not where it is: mid-move it is on the body.
  const onFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget;
    onFocusWithin(next instanceof Node && frame.contains(next));
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button === 0) {
      onDragStart();
    }
  };
  frame.addEventListener('focusin', onFocusIn);
  frame.addEventListener('focusout', onFocusOut);
  root.addEventListener('pointerdown', onPointerDown);
  const view = root.ownerDocument.defaultView ?? window;
  view.addEventListener('pointerup', onDragEnd);
  view.addEventListener('pointercancel', onDragEnd);
  // Focus may already be in the editor as the listeners attach.
  const active = frame.ownerDocument.activeElement;
  onFocusWithin(active != null && frame.contains(active));
  return () => {
    frame.removeEventListener('focusin', onFocusIn);
    frame.removeEventListener('focusout', onFocusOut);
    root.removeEventListener('pointerdown', onPointerDown);
    view.removeEventListener('pointerup', onDragEnd);
    view.removeEventListener('pointercancel', onDragEnd);
  };
}

/**
 * Whether focus is in the editor's frame and whether a primary press is
 * dragging in its editable root. `onFocusLeave` runs when focus leaves the
 * frame; pass a stable callback, since a new one attaches the listeners again.
 */
export function useEditorFocusAndDrag(
  editor: LexicalEditor,
  onFocusLeave?: () => void,
): EditorFocusAndDrag {
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Syncs with the root element Lexical attaches, and with the document's
  // pointer releases.
  useEffect(() => {
    let detach: (() => void) | null = null;
    const endDrag = () => setIsDragging(false);
    const unregister = editor.registerRootListener(root => {
      detach?.();
      detach = null;
      if (root == null) {
        setIsFocusWithin(false);
        setIsDragging(false);
        return;
      }
      detach = watchFocusAndDrag(root, {
        onFocusWithin: isWithin => {
          setIsFocusWithin(isWithin);
          if (!isWithin) {
            onFocusLeave?.();
          }
        },
        onDragStart: () => setIsDragging(true),
        onDragEnd: endDrag,
      });
    });
    return () => {
      unregister();
      detach?.();
    };
  }, [editor, onFocusLeave]);

  return {isFocusWithin, isDragging};
}
