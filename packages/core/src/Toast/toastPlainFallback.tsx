// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file toastPlainFallback.tsx
 * @input Toasts that wait for a toast viewport that did not load
 * @output Exports showPlainToasts, hidePlainToast and clearPlainToasts: each
 *   waiting toast's body as plain text at the bottom of the page, or of the
 *   latest open modal, announced once through Core's shared announcer, until
 *   the viewport loads or the toast hides
 * @position Toast's deferred viewport. A bundler that loads chunks as native
 *   modules cannot load a chunk again after its download failed, so without
 *   this a toast would be lost until reload. It uses no Core component, so it
 *   costs almost nothing on a page that never needs it.
 */

import {createRoot, type Root} from 'react-dom/client';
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

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let stopPlacing: (() => void) | null = null;
let shown: ToastEntry[] = [];
const spoken = new Set<string>();

// An open modal makes the rest of the page inert and covers it. So the text
// goes into the latest open modal, as the viewport's host does.
function place(): void {
  if (container?.parentNode == null) {
    return;
  }
  const parent = getActiveModalOutlet() ?? document.body;
  if (container.parentNode !== parent) {
    parent.appendChild(container);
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
    container.style.cssText =
      'position:fixed;inset-inline:0;bottom:0;z-index:2147483647;text-align:center';
    root = createRoot(container);
  }
  if (shown.length === 0) {
    stopPlacing?.();
    stopPlacing = null;
    container.remove();
  } else {
    if (container.parentNode == null) {
      document.body.appendChild(container);
    }
    stopPlacing ??= subscribeModalOutlets(place);
    place();
  }
  root?.render(
    shown.map(entry => (
      <div
        key={entry.id}
        ref={element => speak(entry, element)}
        style={{
          margin: 8,
          padding: 8,
          background: 'Canvas',
          color: 'CanvasText',
          border: '1px solid',
        }}>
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
