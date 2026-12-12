// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CheckIndicator (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CheckIndicator.ts). Core documents the three indicators in one doc, Indicator/Indicator.doc.mjs,
// so `doc` names it with the component. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CheckIndicator',
  doc: {file: 'Indicator/Indicator', component: 'CheckIndicator'},
  /** The check glyph (or the children slot box); `id`/`isHidden` land on it. Unchecked draws nothing, as in core. */
  baseTarget: 'root',
  slots: {
    /** Replaces the check in every state: the owner's busy Spinner (one element). */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
