// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SelectableCard (rn-library.md section 4; authored by A §1.2: upstream has no
// components/SelectableCard.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SelectableCard',
  /** The card is the press target (one Pressable); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {label: 'text', children: 'content'},
  callbacks: ['onChange'],
  sameMeaning: {children: "the component's content, as on the web"},
};
