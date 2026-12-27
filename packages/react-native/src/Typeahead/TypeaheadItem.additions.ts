// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TypeaheadItem (rn-library.md section 4; authored by A §1.2: upstream has no components/TypeaheadItem.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TypeaheadItem',
  /** The result row content (a static Item); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  typeImports: {SearchableItem: 'internal/searchSource'},
  /** core: "Icon or avatar to display before the label", a part rather than an icon name. */
  slots: {icon: 'content'},
};
