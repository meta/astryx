// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/presentationSettle.ts
 * @input Sheet dismissals as they start (BottomSheet) and the presentations that wait for them (the file picker)
 * @output `beginDismissal()` (returns its end) and `whenPresentationsSettle()`: a system presentation asked for while a
 *   sheet is still leaving waits until it has left
 * @position gap gap-art-sheet-then-picker: on iOS a view controller presented while another is being dismissed is not
 *   shown (UIKit refuses a presentation while one is in progress, with no error to JavaScript), so a file picker opened
 *   from a sheet row right after closing the sheet never appeared; 600 ms later it did. A dismissal counts from the
 *   sheet's close until it has left the screen plus UIKit's settle time, and never longer than a cap, so a lost end
 *   can only delay a presentation, never block it.
 */
import {Platform} from 'react-native';

/** UIKit's dismissal of a presented controller after the sheet's own exit motion (iOS; elsewhere nothing waits). */
export const DISMISS_SETTLE_MS = Platform.OS === 'ios' ? 350 : 0;
/** The longest a dismissal holds presentations back, whatever happens to its end. */
export const DISMISS_CAP_MS = 1500;

let pending = 0;
let openSheets = 0;
let waiters: Array<() => void> = [];

/** Counts a sheet as open (BottomSheet, while open); returns the release. A presentation asked for while one is open may be about to race its close. */
export function markSheetOpen(): () => void {
  openSheets += 1;
  let released = false;
  return () => {
    if (released) {
      return;
    }
    released = true;
    openSheets -= 1;
  };
}

/** Whether a presentation must check first: a sheet is open (its close may be in this same handler) or leaving. */
export function presentationMayWait(): boolean {
  return pending > 0 || openSheets > 0;
}

function release(): void {
  if (pending > 0) {
    return;
  }
  const ready = waiters;
  waiters = [];
  for (const resolve of ready) {
    resolve();
  }
}

/** Marks a sheet dismissal as started; call the returned function once it has left (idempotent; capped). */
export function beginDismissal(): () => void {
  pending += 1;
  let ended = false;
  const end = () => {
    if (ended) {
      return;
    }
    ended = true;
    clearTimeout(cap);
    pending -= 1;
    release();
  };
  const cap = setTimeout(end, DISMISS_CAP_MS);
  return end;
}

/**
 * Resolves once no sheet dismissal is in progress. It first yields one task, so a sheet closed in the same handler (a
 * row's onClick that closes the sheet, then picks) has committed and begun its dismissal before this looks.
 */
export async function whenPresentationsSettle(): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 0));
  if (pending === 0) {
    return;
  }
  await new Promise<void>(resolve => waiters.push(resolve));
}

/** Test seam: forget every open sheet and dismissal (a test's trees are not unmounted between tests). */
export function resetPresentationSettle(): void {
  pending = 0;
  openSheets = 0;
  release();
}

/** Test seam: whether a dismissal is in progress. */
export function isDismissing(): boolean {
  return pending > 0;
}
