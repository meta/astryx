// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DropdownMenuRadioGroup (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DropdownMenuRadioGroup',
  /** The group wrapper around its radio rows. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the group's radio rows, as on the web"},
};
