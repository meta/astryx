// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TreeList (rn-library.md section 4; authored by A §1.2: upstream has no components/TreeList.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TreeList',
  doc: {file: 'TreeList/TreeList', component: 'TreeList'},
  /** The tree View (role tree) that holds the header and the rows; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {header: 'content'},
  types: {
    /**
     * Core's `TreeListItemData` (its source is not vendored). The doc names id, label, children and isExpanded; the
     * description, start and end content come from the doc's anatomy (Item description, Start content, End content)
     * and isSelected/isDisabled from the item theming target's states. The per-item xstyle, className and style are
     * web styling inputs and are left out.
     */
    TreeListItemData: {
      id: {type: {kind: 'string'}},
      label: {type: {kind: 'string'}},
      description: {type: {kind: 'string'}, optional: true},
      startContent: {type: {kind: 'content'}, optional: true},
      endContent: {type: {kind: 'content'}, optional: true},
      children: {
        type: {kind: 'array', of: {kind: 'named', name: 'TreeListItemData'}},
        optional: true,
      },
      isExpanded: {type: {kind: 'boolean'}, optional: true},
      isSelected: {type: {kind: 'boolean'}, optional: true},
      isDisabled: {type: {kind: 'boolean'}, optional: true},
    },
  },
};
