// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CheckboxListItem (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CheckboxListItem.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CheckboxListItem',
  /** The pressable row (role checkbox); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Words: a plain-text label names the checkbox (core's rich ReactNode label, and aria-label with it, stay on the web). */
    label: 'text',
    /** Secondary words below the label; the checkbox's hint. */
    description: 'text',
    /** Trailing parts after the label: a Badge, a count, a Token (one or two). */
    endContent: 'content',
  },
  typeOverrides: {
    /** core's `boolean | 'indeterminate'` is a union of different kinds; kept whole through the library type below. */
    isChecked: 'CheckboxValue',
  },
  /** core's tri-state value, shared with CheckboxInput; imported because no portable record expresses it. */
  typeImports: {CheckboxValue: 'CheckboxInput/internal/checkboxValue'},
};
