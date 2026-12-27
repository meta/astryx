// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for LayoutHeader (rn-library.md section 4; authored by A §1.2: upstream has no components/LayoutHeader.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'LayoutHeader',
  baseTarget: 'container',
  webOnly: {
    padding: 'padding comes from the Layout',
  },
  doc: {file: 'Layout/LayoutHeader'},
  slots: {children: 'content', label: 'text'},
  sameMeaning: {children: "the component's content, as on the web"},
};
