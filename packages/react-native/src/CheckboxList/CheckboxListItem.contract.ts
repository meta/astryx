// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CheckboxList/CheckboxListItem.doc.mjs) with this library's additions (./CheckboxListItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   aria-label (HTML attribute)
// diverges from upstream: none
// type overrides:
//   isChecked (doc type replaced by `CheckboxValue`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   CheckboxValue (src/CheckboxInput/internal/checkboxValue)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {CheckboxValue} from '../CheckboxInput/internal/checkboxValue';

/** CheckboxListItem core contract: shared by iOS and Android. */
export interface CheckboxListItemCoreProps extends AstryxSharedBaseProps {
  /** Primary text label for the item. Rich labels may contain links or buttons, which keep their own behavior without toggling the item. A ReactNode label names the checkbox from its visible text; pass aria-label only when that text is absent, or include all visible label words in the override. */
  label: string;
  /** Identity key. Required when the parent CheckboxList has a value array; the item throws without it there. */
  value?: string;
  /** Secondary content below the label. String or ReactNode. Exposed as the checkbox's accessible description through aria-describedby, so assistive technology can tell it is the explanation for that choice. */
  description?: string;
  /** Content rendered after the label area. */
  endContent?: React.ReactNode;
  /** Vertical alignment of the start and end content against the label, passed through to Item unchanged. `first-line` keeps a small mark (a checkbox) level with the first line of a wrapped label. See Item.align. */
  align?: 'center' | 'start' | 'first-line';
  /** Whether this individual item is disabled. */
  isDisabled?: boolean;
  /** Whether this item is loading. Shows a spinner inside the checkbox and blocks interaction on this item. In collection mode, the toggled item also shows this automatically while the parent changeAction is pending. */
  isLoading?: boolean;
  /** Direct checked state in standalone mode: inside List, or inside a CheckboxList without value (for example, a select-all item). Ignored when the parent CheckboxList has a value array. */
  isChecked?: CheckboxValue;
  /** Direct check handler in standalone mode: inside List, or inside a CheckboxList without value. Ignored when the parent CheckboxList has a value array; that list's onChange receives the change. */
  onCheck?: (checked: boolean) => void;
}

export const CHECKBOX_LIST_ITEM_CONTRACT: ContractData = {
  name: 'CheckboxListItem',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'string', required: false},
    description: {kind: 'string', required: false},
    endContent: {kind: 'content', required: false},
    align: {
      kind: 'enum',
      required: false,
      values: ['center', 'start', 'first-line'],
      default: 'center',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    isChecked: {kind: 'named', required: false},
    onCheck: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['aria-label'],
  divergesFromUpstream: [],
  typeOverrides: ['isChecked'],
};
