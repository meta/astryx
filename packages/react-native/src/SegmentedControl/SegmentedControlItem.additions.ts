// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SegmentedControlItem (rn-library.md section 4; authored by A §1.2: upstream has no
// components/SegmentedControlItem.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SegmentedControlItem',
  /** The segment's Pressable (role radio); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {icon: 'icon'},
  divergesFromUpstream: {
    icon: 'icon slot declared ahead of upstream (core types it as free-form content), DECISIONS A1',
  },
};
