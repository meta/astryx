// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for EmptyState (rn-library.md section 4; authored by A §1.2: upstream has no components/EmptyState.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'EmptyState',
  /** The centred container; `id`/`isHidden` land on it. */
  baseTarget: 'container',
  slots: {
    /** One decorative glyph by shared icon name above the title (an illustration needs a content slot; not offered). */
    icon: 'icon',
    /** Next-step Buttons, one or two. */
    actions: 'content',
  },
};
