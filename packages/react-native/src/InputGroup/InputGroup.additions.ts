// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for InputGroup (rn-library.md section 4; authored by A §1.2: upstream has no components/InputGroup.ts).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'InputGroup',
  // A surface that holds its addons and input (A §1.2 rule 9).
  baseTarget: 'container',
  slots: {
    /** Many parts in a row: InputGroupText and Button/IconButton addons around one input (TextInput or NumberInput here). */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    'data-testid': 'web test selector; RN uses the id base prop (testID)',
  },
};
