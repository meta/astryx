// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CheckboxInput/internal/checkboxValue.ts
 * @input None (type definition and two pure helpers)
 * @output `CheckboxValue`, core's tri-state checkbox value, plus how it maps to an indicator state, an
 *   accessibility `checked` state and the next value a press produces
 * @position Imported by the generated CheckboxInput and CheckboxListItem contracts (`typeImports`): core's
 *   `boolean | 'indeterminate'` is a union of different kinds no portable record can express, so the RN contract
 *   keeps core's exact type from here instead of narrowing it. Shared by CheckboxInput and CheckboxListItem (B10).
 */

/** Checked (`true`), unchecked (`false`) or indeterminate: core CheckboxInput `value`, CheckboxListItem `isChecked`. */
export type CheckboxValue = boolean | 'indeterminate';

/** The CheckboxIndicator state that draws a value. */
export function indicatorState(
  value: CheckboxValue,
): 'checked' | 'unchecked' | 'indeterminate' {
  if (value === 'indeterminate') {
    return 'indeterminate';
  }
  return value ? 'checked' : 'unchecked';
}

/** React Native's `accessibilityState.checked`: `'mixed'` for indeterminate. */
export function accessibilityChecked(value: CheckboxValue): boolean | 'mixed' {
  return value === 'indeterminate' ? 'mixed' : value;
}

/** core (a native checkbox): a press on an unchecked or indeterminate box checks it; a checked box unchecks. */
export function nextChecked(value: CheckboxValue): boolean {
  return value !== true;
}
