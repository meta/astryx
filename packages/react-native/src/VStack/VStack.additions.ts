// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for VStack (rn-library.md section 4). The upstream object, packages/native/src/components/VStack.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged;
// nothing is added. upstream's shared STACK_SLOTS ({children: 'content'}, components/stackShared.ts) is inlined
// because library sources may not import upstream/. Its contract is generated from core's Stack documentation.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'VStack',
  baseTarget: 'container',
  doc: {file: 'Stack', component: 'VStack'},
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
};
