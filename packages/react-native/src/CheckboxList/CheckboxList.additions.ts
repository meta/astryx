// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CheckboxList (rn-library.md section 4; authored by A §1.2: upstream has no components/CheckboxList.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CheckboxList',
  /** The field column (label, items, status); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  webOnly: {
    isOptional: 'new in core 0.7.17; not offered here yet',
    isRequired: 'new in core 0.7.17; not offered here yet',
  },
  slots: {
    /** The items: CheckboxListItem elements (many), each its own checkbox element. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
