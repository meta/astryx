// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ProgressBar (rn-library.md section 4). The upstream object, packages/native/src/components/ProgressBar.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged. Its
// contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ProgressBar',
  baseTarget: 'root',
  divergesFromUpstream: {
    valueText:
      'value words such as "3 of 5 steps": core formats the value with formatValueLabel, a callback that returns a string, which the portable contract can\'t carry; the words themselves can be given',
  },
  libraryProps: {
    valueText: {
      type: {kind: 'string'},
      optional: true,
      doc: 'The value words drawn beside the label and read as the value, in place of the percentage ("3 of 5 steps"); only with hasValueLabel, and not while indeterminate. Formatted by the caller (core\'s formatValueLabel, as a string).',
    },
  },
};
