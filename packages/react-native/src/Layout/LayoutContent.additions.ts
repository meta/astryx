// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for LayoutContent (rn-library.md section 4; authored by A §1.2: upstream has no components/LayoutContent.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'LayoutContent',
  baseTarget: 'container',
  doc: {file: 'Layout/LayoutContent'},
  slots: {children: 'content', label: 'text'},
  sameMeaning: {children: "the component's content, as on the web"},
};
