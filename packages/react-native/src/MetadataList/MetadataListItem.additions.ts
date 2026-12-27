// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for MetadataListItem (rn-library.md section 4; authored by A §1.2: upstream has no
// components/MetadataListItem.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'MetadataListItem',
  /** The entry's View (label and value); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
  slots: {children: 'content', icon: 'content'},
  sameMeaning: {children: "the entry's value, as on the web"},
};
