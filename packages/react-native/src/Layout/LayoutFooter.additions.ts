// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for LayoutFooter (rn-library.md section 4; authored by A §1.2: upstream has no components/LayoutFooter.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'LayoutFooter',
  baseTarget: 'container',
  webOnly: {
    padding: 'padding comes from the Layout',
  },
  doc: {file: 'Layout/LayoutFooter'},
  slots: {children: 'content', label: 'text'},
  sameMeaning: {children: "the component's content, as on the web"},
};
