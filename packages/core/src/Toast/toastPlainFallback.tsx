// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file toastPlainFallback.tsx
 * @input Toasts that wait for a toast viewport that did not load
 * @output Exports showPlainToasts, hidePlainToast and clearPlainToasts: each
 *   waiting toast's body as plain text in the top layer at the bottom of the
 *   page, or of the latest open modal, announced once through Core's shared
 *   announcer, until the viewport loads or the toast hides
 * @position Toast's deferred viewport. An older browser keeps a native module
 *   whose download failed until the page reloads, so without this a toast
 *   would be lost there. It uses no Core component.
 */

import {createRoot, type Root} from 'react-dom/client';
import * as stylex from '@stylexjs/stylex';
import {
  announceInModal,
  announceMessage,
  enclosingModalDialog,
} from '../hooks/useAnnounce';
import {
  getActiveModalOutlet,
  subscribeModalOutlets,
} from '../Layer/modalOutlet';
import type {ToastEntry} from './types';

// The strip is a manual popover: it shows in the top layer, above the page,
// without covering it with a box of its own. The popover's own box styles
// are reset, so only the toasts take space.
const styles = stylex.create({
  strip: {
    position: 'fixed',
    insetInline: 0,
    insetBlockStart: 'auto',
    insetBlockEnd: 0,
    width: 'auto',
    height: 'auto',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    overflow: 'visible',
    backgroundColor: 'transparent',
    color: 'inherit',
    textAlign: 'center',
  },
  toast: {
    margin: 8,
    padding: 8,
    backgroundColor: 'Canvas',
    color: 'CanvasText',
    borderWidth: 1,
    borderStyle: 'solid',
  },
});

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let stopPlacing: (() => void) | null = null;
let shown: ToastEntry[] = [];
const spoken = new Set<string>();

// An open modal makes the rest of the page inert and covers it. So the text
// goes into the latest open modal, as the viewport's host does, and enters
// the top layer again to show above the modal that just opened.
function place(): void {
  if (container?.parentNode == null) {
    return;
  }
  const parent = getActiveModalOutlet() ?? document.body;
  if (container.parentNode !== parent) {
    parent.appendChild(container);
  }
  if (typeof container.showPopover !== 'function') {
    return;
  }
  try {
    if (container.matches(':popover-open')) {
      container.hidePopover();
    }
    container.showPopover();
  } catch {
    /* the popover API is not supported */
  }
}

// The card carries no live role. Its words go through the shared announcer,
// or the region of the modal it sits in, as a viewport toast's words do.
function speak(entry: ToastEntry, element: HTMLElement | null): void {
  if (element == null || spoken.has(entry.id)) {
    return;
  }
  spoken.add(entry.id);
  const text = element.textContent?.trim() ?? '';
  if (text === '') {
    return;
  }
  const politeness = entry.options.type === 'error' ? 'assertive' : 'polite';
  const modal = enclosingModalDialog(element);
  if (modal != null) {
    announceInModal(modal, text, politeness);
  } else {
    announceMessage(text, politeness);
  }
}

function render(): void {
  if (container == null) {
    container = document.createElement('div');
    container.setAttribute('popover', 'manual');
    container.className = stylex.props(styles.strip).className ?? '';
    root = createRoot(container);
  }
  if (shown.length === 0) {
    stopPlacing?.();
    stopPlacing = null;
    container.remove();
  } else {
    if (container.parentNode == null) {
      document.body.appendChild(container);
      place();
    }
    stopPlacing ??= subscribeModalOutlets(place);
  }
  root?.render(
    shown.map(entry => (
      <div
        key={entry.id}
        ref={element => speak(entry, element)}
        {...stylex.props(styles.toast)}>
        {entry.options.body}
      </div>
    )),
  );
}

/** Shows each toast not yet shown; `onAutoHide` runs when one hides itself. */
export function showPlainToasts(
  entries: ReadonlyArray<ToastEntry>,
  onAutoHide: (id: string) => void,
): void {
  if (typeof document === 'undefined') {
    return;
  }
  for (const entry of entries) {
    if (shown.some(item => item.id === entry.id)) {
      continue;
    }
    shown = [...shown, entry];
    // The viewport that may load later shows this toast without announcing it.
    entry.isAnnounced = true;
    const {
      type,
      isAutoHide = type !== 'error',
      autoHideDuration = 5000,
    } = entry.options;
    if (isAutoHide) {
      setTimeout(() => {
        hidePlainToast(entry.id);
        onAutoHide(entry.id);
      }, autoHideDuration);
    }
  }
  render();
}

export function hidePlainToast(id: string): void {
  if (shown.some(entry => entry.id === id)) {
    shown = shown.filter(entry => entry.id !== id);
    render();
  }
}

/** Removes every plain toast once the viewport takes the toasts. */
export function clearPlainToasts(): void {
  if (shown.length > 0) {
    shown = [];
    render();
  }
}
