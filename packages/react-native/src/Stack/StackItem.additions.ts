// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for StackItem (rn-library.md section 4; authored by A §1.2: upstream has no components/StackItem.ts).
// The manifest lists no docSource for StackItem, but core's Stack documentation documents it as a component of
// the Stack doc, so the contract is generated from that entry instead of hand-reduced from core source.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'StackItem',
  baseTarget: 'container',
  doc: {file: 'Stack', component: 'StackItem'},
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
};
