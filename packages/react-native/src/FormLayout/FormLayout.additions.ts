// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for FormLayout (rn-library.md section 4; authored by A §1.2: upstream has no components/FormLayout.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'FormLayout',
  baseTarget: 'container',
  webOnly: {
    defaultEntryErrorBehavior:
      'the fields here have no typed-entry rejection message of their own yet',
  },
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
};
