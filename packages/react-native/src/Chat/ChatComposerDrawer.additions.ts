// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatComposerDrawer (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatComposerDrawer.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatComposerDrawer',
  /** The drawer panel; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Tokens, chips, previews. */
    children: 'content',
    /** Replaces the default count Badge + label while collapsed. */
    collapsedSummary: 'content',
  },
  sameMeaning: {
    children: "the component's content (the drawer items), as on the web",
  },
};
