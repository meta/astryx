// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/BottomSheet/internal/close.ts
 * @input purpose, header, hasCloseButton (library addition)
 * @output Whether a sheet draws its Close for touch (it is in the tree for screen readers either way, per purpose)
 * @position Shared by the drawn sheet (BottomSheet.shared.tsx) and the native one (internal/NativeSheet.tsx).
 *   Rules R19 asks every modal for a visible, non-gesture way out: a header-less `info` sheet draws Close beside the
 *   grabber. A sheet with a `header` owns its toolbar (Tokenizer, PowerSearch: Cancel · Save), and content that ends
 *   in its own Cancel (AlertDialog's drawn action rows, a confirm) passes hasCloseButton={false}; both keep Close for screen
 *   readers only, so they never show two ways out.
 */
import type React from 'react';
import type {DismissReason} from '../../platform/presentationHost';

export function drawsCloseButton(
  purpose: 'info' | 'form' | 'required' | undefined,
  header: React.ReactNode,
  hasCloseButton: boolean | undefined,
): boolean {
  const hasHeader = header !== undefined && header !== null && header !== false;
  return (
    (purpose ?? 'info') === 'info' && !hasHeader && hasCloseButton !== false
  );
}

/**
 * A dismissal the sheet's purpose held (`onDismissAttempt`), and how the person tried it: `swipe` (a drag past the
 * dismiss line, which rubber-bands back), `scrim` (a tap outside), `escape` (VoiceOver's two-finger scrub), `back`
 * (Android or system back).
 */
export type BottomSheetDismissReason = Exclude<DismissReason, 'system'>;
export type BottomSheetDismissAttemptEvent = {
  readonly reason: BottomSheetDismissReason;
};

/**
 * What Android back and the escape gesture (VoiceOver's two-finger scrub) do, by purpose: an `info` sheet closes; a
 * `form` sheet with `onDismissAttempt` reports an attempt (the app asks, e.g. Discard / Keep editing), exactly as a
 * swipe or scrim tap on it does, and closes without one; a `required` sheet reports the attempt when given and is
 * otherwise held (undefined: back does nothing), so back never closes a dirty form sheet without asking. The
 * attempt carries `reason` (the escape gesture or back).
 */
export function escapeAction(
  purpose: 'info' | 'form' | 'required' | undefined,
  close: () => void,
  onDismissAttempt:
    ((event: BottomSheetDismissAttemptEvent) => void) | undefined,
  reason: 'escape' | 'back',
): (() => void) | undefined {
  const attempt = onDismissAttempt
    ? () => onDismissAttempt({reason})
    : undefined;
  if (purpose === 'required') {
    return attempt;
  }
  if (purpose === 'form') {
    return attempt ?? close;
  }
  return close;
}
