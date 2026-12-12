// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for BaseTypeahead (rn-library.md section 4; authored by A §1.2: upstream has no components/BaseTypeahead.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'BaseTypeahead',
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
  slots: {emptySearchText: 'text'},
  webOnly: {
    inputTabIndex:
      'web tab order (a legacy alias of tabIndex); touch platforms have no tab index',
    inputId:
      'legacy alias of the web id; the base id is the field identifier here',
    ariaDescribedBy:
      'web described-by reference; React Native has no described-by relation',
  },
};
