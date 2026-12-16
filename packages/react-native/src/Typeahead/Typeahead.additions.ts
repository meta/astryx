// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Typeahead (rn-library.md section 4; authored by A §1.2: upstream has no components/Typeahead.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Typeahead',
  /** The RN TextInput: `id`/`isHidden` land on the typeable element. */
  baseTarget: 'control',
  handle: 'InputHandle',
  typeOverrides: {
    /** core's generic `SearchSource<T>`: the item type narrowed to SearchableItem (DECISIONS I2). */
    searchSource: 'SearchSource',
    /** core's `T | null`: the nullable item, declared in library code (a nullable record has no portable form). */
    value: 'TypeaheadValue',
    onChange: '(item: TypeaheadValue) => void',
  },
  typeImports: {
    SearchSource: 'internal/searchSource',
    TypeaheadValue: 'Typeahead/internal/searchSource',
  },
  slots: {startIcon: 'icon', emptySearchText: 'text'},
};
