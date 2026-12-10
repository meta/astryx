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
import {sharedForReact} from '../utils/sharedForReact';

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

// One strip per React for every copy of Core, so a swizzled copy's toasts
// and the package's show in one place and each is announced once.
const plain = sharedForReact('toast/plain-fallback', 1, () => ({
  container: null as HTMLDivElement | null,
  root: null as Root | null,
  stopPlacing: null as (() => void) | null,
  shown: [] as ToastEntry[],
  spoken: new Set<string>(),
}));

// An open modal makes the rest of the page inert and covers it. So the text
// goes into the latest open modal, as the viewport's host does, and enters
// the top layer again to show above the modal that just opened.
function place(): void {
  if (plain.container?.parentNode == null) {
    return;
  }
  const parent = getActiveModalOutlet() ?? document.body;
  if (plain.container.parentNode !== parent) {
    parent.appendChild(plain.container);
  }
  if (typeof plain.container.showPopover !== 'function') {
    return;
  }
  try {
    if (plain.container.matches(':popover-open')) {
      plain.container.hidePopover();
    }
    plain.container.showPopover();
  } catch {
    /* the popover API is not supported */
  }
}

// The card carries no live role. Its words go through the shared announcer,
// or the region of the modal it sits in, as a viewport toast's words do.
function speak(entry: ToastEntry, element: HTMLElement | null): void {
  if (element == null || plain.spoken.has(entry.id)) {
    return;
  }
  plain.spoken.add(entry.id);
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
  if (plain.container == null) {
    plain.container = document.createElement('div');
    plain.container.setAttribute('popover', 'manual');
    plain.container.className = stylex.props(styles.strip).className ?? '';
    plain.root = createRoot(plain.container);
  }
  if (plain.shown.length === 0) {
    plain.stopPlacing?.();
    plain.stopPlacing = null;
    plain.container.remove();
  } else {
    if (plain.container.parentNode == null) {
      document.body.appendChild(plain.container);
      place();
    }
    plain.stopPlacing ??= subscribeModalOutlets(place);
  }
  plain.root?.render(
    plain.shown.map(entry => (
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
    if (plain.shown.some(item => item.id === entry.id)) {
      continue;
    }
    plain.shown = [...plain.shown, entry];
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
  if (plain.shown.some(entry => entry.id === id)) {
    plain.shown = plain.shown.filter(entry => entry.id !== id);
    render();
  }
}

/** Removes every plain toast once the viewport takes the toasts. */
export function clearPlainToasts(): void {
  if (plain.shown.length > 0) {
    plain.shown = [];
    render();
  }
}
