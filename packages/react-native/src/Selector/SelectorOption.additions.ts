// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SelectorOption (rn-library.md section 4; authored by A §1.2: upstream has no components/SelectorOption.ts).
// Its contract is the `.contract.ts` beside it. Core's free-form label/description become text slots, the icon an
// icon slot and endContent a content slot.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SelectorOption',
  /** The option content row (a static Item); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    label: 'text',
    description: 'text',
    icon: 'icon',
    endContent: 'content',
  },
};
