// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/RadioList/RadioListItem.doc.mjs) with this library's additions (./RadioListItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   aria-label (HTML attribute)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** RadioListItem core contract: shared by iOS and Android. */
export interface RadioListItemCoreProps extends AstryxSharedBaseProps {
  /** Primary label for the radio item. Rich labels may contain links or buttons, which keep their own behavior without selecting the item. The label text names the radio; use aria-label only when that text is absent, or retain every visible label word in the override. */
  label: string;
  /** Value of this radio item. */
  value: string;
  /** Secondary content displayed below the label. Links and buttons keep their own click behaviour — the row only delegates clicks from its non-interactive surface to the radio. */
  description?: string;
  /** Vertical alignment of the start and end content against the label, passed through to Item unchanged. `first-line` keeps a small mark (a radio) level with the first line of a wrapped label. See Item.align. */
  align?: 'center' | 'start' | 'first-line';
  /** Whether this individual radio item is disabled. */
  isDisabled?: boolean;
  /** Content to render before the radio circle. */
  startContent?: React.ReactNode;
  /** Content to render after the label. */
  endContent?: React.ReactNode;
}

export const RADIO_LIST_ITEM_CONTRACT: ContractData = {
  name: 'RadioListItem',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    align: {
      kind: 'enum',
      required: false,
      values: ['center', 'start', 'first-line'],
      default: 'center',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    startContent: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['aria-label'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
