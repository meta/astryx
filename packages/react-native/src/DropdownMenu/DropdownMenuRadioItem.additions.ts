// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DropdownMenuRadioItem (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DropdownMenuRadioItem',
  /** The radio menuitem row. */
  baseTarget: 'root',
  slots: {
    icon: 'icon',
    label: 'text',
    description: 'text',
    endContent: 'content',
  },
};
