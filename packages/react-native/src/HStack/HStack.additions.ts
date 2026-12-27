// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for HStack (rn-library.md section 4). The upstream object, packages/native/src/components/HStack.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged;
// library values are added (vAlign/align 'baseline'). upstream's shared STACK_SLOTS ({children: 'content'}, components/stackShared.ts) is inlined
// because library sources may not import upstream/. Its contract is generated from core's Stack documentation.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'HStack',
  baseTarget: 'container',
  doc: {file: 'Stack', component: 'HStack'},
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  divergesFromUpstream: {
    vAlign:
      "library value 'baseline' (for a price and its unit, a title and a count): children line up on their first text baseline, as CSS align-items: baseline and SwiftUI's .firstTextBaseline",
    align: "library value 'baseline', as vAlign",
  },
  libraryValues: {vAlign: ['baseline'], align: ['baseline']},
};
