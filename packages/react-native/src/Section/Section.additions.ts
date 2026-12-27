// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Section (rn-library.md section 4; authored by A §1.2: upstream has no components/Section.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Section',
  baseTarget: 'container',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
};
