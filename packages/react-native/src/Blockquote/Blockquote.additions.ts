// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Blockquote (rn-library.md section 4; authored by A §1.2: upstream has no
// components/Blockquote.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Blockquote',
  /** The quote View (rule + quotation + attribution); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The quotation: words (drawn as the quote's text) or Text/Code parts, one or many. */
    children: 'content',
    /** The attribution after the quotation: words or one Text/Link part. */
    cite: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
