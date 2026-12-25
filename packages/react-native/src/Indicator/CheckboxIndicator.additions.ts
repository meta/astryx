// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CheckboxIndicator (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CheckboxIndicator.ts). Core documents the three indicators in one doc, Indicator/Indicator.doc.mjs,
// so `doc` names it with the component. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CheckboxIndicator',
  doc: {file: 'Indicator/Indicator', component: 'CheckboxIndicator'},
  /** The box View; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Replaces the state mark inside the box: the owner's busy Spinner (one element), as CheckboxInput passes it. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
