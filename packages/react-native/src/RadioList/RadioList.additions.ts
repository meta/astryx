// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for RadioList (rn-library.md section 4; authored by A §1.2: upstream has no components/RadioList.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'RadioList',
  /** The field column (label, radio group, status); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The options: RadioListItem elements (many), each its own radio element. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
