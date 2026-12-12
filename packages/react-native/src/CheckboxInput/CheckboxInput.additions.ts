// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CheckboxInput (rn-library.md section 4; authored by A §1.2: upstream has no components/CheckboxInput.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CheckboxInput',
  /** The pressable row (box, label block); `id`/`isHidden` land on it, as Switch's row. */
  baseTarget: 'root',
  slots: {labelIcon: 'icon'},
  divergesFromUpstream: {
    labelIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
  },
  typeOverrides: {
    /** core's `boolean | 'indeterminate'` is a union of different kinds; kept whole through the library type below. */
    value: 'CheckboxValue',
  },
  /** core's tri-state value; no portable record expresses a boolean-or-word union, so it is imported (rn-library.md section 5). */
  typeImports: {CheckboxValue: 'CheckboxInput/internal/checkboxValue'},
};
