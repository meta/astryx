// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/accessibleNameOverride.ts
 * @input A press control's visible words and the caller's `accessibilityLabel`
 * @output A development warning when the spoken name leaves out the visible words; the doc text the props share
 * @position Button, IconButton and ToggleButton take React Native's `accessibilityLabel` and `accessibilityHint` (gap:
 *   an app needs distinct names for two Approve buttons). The label replaces the composed name for VoiceOver and
 *   TalkBack; Voice Control and Voice Access match what the person says against that name, and people say the words
 *   they see, so a name that leaves them out cannot be spoken to (WCAG 2.5.3, Label in Name). Put the visible words
 *   first ("Approve Ana's request"), never replace them.
 */

const warned = new Set<string>();

/** Test helper: forgets which names already warned. */
export function resetAccessibleNameWarnings(): void {
  warned.clear();
}

/** `__DEV__` warns once per component and visible text when `name` does not contain the visible words. */
export function warnIfNameHidesVisibleWords(
  component: string,
  name: string | undefined,
  visible: string | undefined,
): void {
  if (!__DEV__ || name === undefined || visible === undefined) {
    return;
  }
  const words = visible.trim();
  if (
    words === '' ||
    name.toLocaleLowerCase().includes(words.toLocaleLowerCase())
  ) {
    return;
  }
  const key = `${component}\u0000${words}`;
  if (warned.has(key)) {
    return;
  }
  warned.add(key);
  console.warn(
    `${component}: accessibilityLabel "${name}" does not contain the visible label "${words}". VoiceOver and TalkBack read accessibilityLabel in place of the label, and Voice Control users say the words they see, so start the accessibilityLabel with the visible words (WCAG 2.5.3, Label in Name).`,
  );
}

/** The `accessibilityLabel` doc the press controls share (their additions). */
export const ACCESSIBILITY_LABEL_DOC =
  'The spoken name, in place of the label (React Native\'s accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: "Approve Ana\'s request"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out.';

/** The `accessibilityHint` doc the press controls share (their additions). */
export const ACCESSIBILITY_HINT_DOC =
  "What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control.";
