// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file toastPlainFallback.tsx
 * @input Toasts that wait for a toast viewport that did not load
 * @output Exports showPlainToasts, hidePlainToast and clearPlainToasts: each
 *   waiting toast's body as plain text at the bottom of the page, announced
 *   through a live region, until the viewport loads or the toast hides
 * @position Toast's deferred viewport. A bundler that loads chunks as native
 *   modules cannot load a chunk again after its download failed, so without
 *   this a toast would be lost until reload. It uses no Core component, so it
 *   costs almost nothing on a page that never needs it.
 */

import {createRoot, type Root} from 'react-dom/client';
import type {ToastEntry} from './types';

let root: Root | null = null;
let shown: ToastEntry[] = [];

// The live region exists before any text goes into it, so a screen reader
// announces each toast that comes.
function render(): void {
  if (root == null) {
    const region = document.createElement('div');
    region.setAttribute('aria-live', 'polite');
    region.style.cssText =
      'position:fixed;inset-inline:0;bottom:0;z-index:2147483647;text-align:center';
    document.body.appendChild(region);
    root = createRoot(region);
  }
  root.render(
    shown.map(entry => (
      <div
        key={entry.id}
        role={entry.options.type === 'error' ? 'alert' : undefined}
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
