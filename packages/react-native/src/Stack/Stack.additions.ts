// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Stack (rn-library.md section 4; authored by A §1.2: upstream has no components/Stack.ts).
// Written the way upstream writes HStack/VStack: the same doc, the same content slot, the stack as container.
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Stack',
  baseTarget: 'container',
  doc: {file: 'Stack', component: 'Stack'},
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
};
