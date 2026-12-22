// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for NumberInput (rn-library.md section 4; authored by A §1.2: upstream has no components/NumberInput.ts).
// Mirrors upstream TextInput.ts for the field family (base props on the control, InputHandle, DECISIONS A6).
// `value` is core's `number | null | undefined`; the contract parser drops null from unions, so NumberInputProps (in
// NumberInput.tsx) restates it as `number | null`: null draws an empty field (a filter with no number yet).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'NumberInput',
  baseTarget: 'control',
  slots: {startIcon: 'icon', labelIcon: 'icon'},
  webOnly: {
    onEntryErrorChange:
      "typed-entry rejection report: the field's typed text has no rejection kinds here yet",
    entryErrorBehavior:
      'when a typed-entry rejection shows: the field has no rejection message of its own yet',
    autoComplete: 'HTML autocomplete attribute',
    isWheelEnabled:
      'pointer-wheel stepping; touch platforms have no scroll wheel over a field',
    hasClear:
      'clearing reports null through onChange, which the portable `(value: number) => void` cannot carry',
  },
  divergesFromUpstream: {
    startIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
    labelIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
    hasNumberSteppers:
      "a quantity stepper beside the field: core shows its steppers only on fine pointers; on a phone − and + buttons are the way to go from 1 to 2 without the keyboard, so they are drawn here at the field's end",
    width:
      "Core's width is a CSS length; here a number of dp for the whole field (a 72 or 96 dp quantity field)",
  },
  typeOverrides: {width: 'number'},
  handle: 'InputHandle',
};
