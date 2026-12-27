// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SegmentedControl (rn-library.md section 4; authored by A §1.2: upstream has no
// components/SegmentedControl.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SegmentedControl',
  /** The track View (radio group); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The segments: SegmentedControlItem elements (two to five). */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
