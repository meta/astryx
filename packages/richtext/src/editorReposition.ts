// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file editorReposition.ts
 * @input A Lexical editor and a measure function
 * @output Exports registerEditorReposition and EditorReposition
 * @position Internal to RichText. The one reposition scheduler for chrome
 *   placed beside the editable text (code block headers, task checkboxes,
 *   the link popover plugin's popover): it measures once per frame after an
 *   editor update, a resize of the editor's root, or a window resize. It
 *   does not listen to scroll: that chrome sits in the positioned element
 *   around the editable text, so it scrolls with it.
 */

import type {LexicalEditor} from 'lexical';
import {observeResize} from '@astryxdesign/core/utils';

/** A registered reposition: schedule a measure, or stop listening. */
export interface EditorReposition {
  /** Asks for a measure in the next frame, as a layout change does. */
  readonly schedule: () => void;
  readonly unregister: () => void;
}

/**
 * Calls `measure` once per frame after each layout change: an editor update,
 * a resize of the editor's root, a window resize, or a `schedule` call.
 */
export function registerEditorReposition(
  editor: LexicalEditor,
  measure: () => void,
): EditorReposition {
  let frame = 0;
  const run = () => {
    frame = 0;
    measure();
  };
  const schedule = () => {
    if (frame === 0) {
      frame = requestAnimationFrame(run);
    }
  };
  let unobserveRoot: (() => void) | null = null;
  const unregisterRoot = editor.registerRootListener(root => {
    unobserveRoot?.();
    unobserveRoot = root == null ? null : observeResize(root, schedule);
    schedule();
  });
  const unregisterUpdate = editor.registerUpdateListener(schedule);
  window.addEventListener('resize', schedule);
  schedule();
  return {
    schedule,
    unregister: () => {
      cancelAnimationFrame(frame);
      unobserveRoot?.();
      unregisterRoot();
      unregisterUpdate();
      window.removeEventListener('resize', schedule);
    },
  };
}
