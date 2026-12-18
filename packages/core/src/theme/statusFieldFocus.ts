// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file statusFieldFocus.ts
 * @input The Field target's choice of field focus paint
 * @output Private paint declarations inherited by standalone status editors
 * @position Core theme compiler; does not export from the theme entry point
 */

const property = '--status-field-focus-color';
const defaultValues = new Set([
  'initial',
  'inherit',
  'unset',
  'revert',
  'revert-layer',
]);

const accentPaint = {
  '--_status-field-focus-shadow': 'none',
  '--_status-field-focus-outline-style': 'var(--focus-outline-style)',
  '--_status-field-focus-forced-border': 'CanvasText',
};

export const statusFieldFocusTreatment = {
  property,
  vars: [property, ...Object.keys(accentPaint)],
  replaces: true,
};

export function statusFieldFocusDeclarations(
  value: string,
): [string, string][] {
  const isDefault = defaultValues.has(value.trim().toLowerCase());
  return [
    [property, isDefault ? 'initial' : value],
    ...Object.entries(accentPaint).map(([name, paint]): [string, string] => [
      name,
      isDefault ? 'initial' : paint,
    ]),
  ];
}
