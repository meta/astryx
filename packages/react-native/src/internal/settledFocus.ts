// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/settledFocus.ts
 * @input a focus to run at mount (a field's auto focus)
 * @output `focusWhenSettled(run)`: iOS runs it now; Android runs it after SETTLED_FOCUS_DELAY_MS and two drawn frames, so
 *   the field that held the keyboard before (unmounted in the same commit: a header field handing over to the search bar)
 *   has finished its teardown. A plain timer, not the interaction manager (removed from React Native core, and an app's
 *   looping default animation would hold it forever). Returns a cancel.
 * @position Android auto focus (SearchField, SearchBar). Focusing during the previous field's teardown raced the input
 *   method's restart: Gboard held the first keys as composing text, the new field showed its hint with no caret and got
 *   no change event (emulator: 1–6 of 10 trials).
 */
import {isIOS} from '../platform/constants';

/** How long Android waits before the two frames: past the previous field's teardown and the input method's restart. */
export const SETTLED_FOCUS_DELAY_MS = 120;

export function focusWhenSettled(run: () => void): () => void {
  if (isIOS()) {
    run();
    return () => undefined;
  }
  let live = true;
  let frame: number | null = null;
  const timer = setTimeout(() => {
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        frame = null;
        if (live) {
          run();
        }
      });
    });
  }, SETTLED_FOCUS_DELAY_MS);
  return () => {
    live = false;
    clearTimeout(timer);
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }
  };
}

/**
 * Android auto focus that keeps the first keys: focus the field on the next frame (the field that held the keyboard,
 * unmounted in the same commit, has detached by then, and keys typed right after opening search land: they were lost
 * while focus waited 120 ms), then once settled (focusWhenSettled) focus it again only if it has lost focus
 * (`isFocused()` false: the previous field's teardown took it) — never while it is focused or being typed in. Public
 * TextInput API only. Returns a cancel. iOS: focus at once.
 */
export function focusNowAndWhenSettled(
  field: () => {focus(): void; isFocused(): boolean} | null | undefined,
): () => void {
  if (isIOS()) {
    field()?.focus();
    return () => undefined;
  }
  let live = true;
  const frame = requestAnimationFrame(() => {
    if (live) {
      field()?.focus();
    }
  });
  const settled = focusWhenSettled(() => {
    const node = field();
    if (node != null && !node.isFocused()) {
      node.focus();
    }
  });
  return () => {
    live = false;
    cancelAnimationFrame(frame);
    settled();
  };
}
