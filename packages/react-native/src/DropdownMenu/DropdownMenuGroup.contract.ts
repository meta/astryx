// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/DropdownMenu/DropdownMenuGroup.doc.mjs) with this library's additions (./DropdownMenuGroup.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (unsupported type "React.CSSProperties")
//   ref (web element reference)
// diverges from upstream:
//   layout (Core draws every group as a list; `row` asks for a horizontal row of icon-only actions (UIKit’s small menu elements, iOS 16+), as a reaction bar at the top of a context menu)
// library additions (core does not document them; offered on iOS and Android): layout
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** DropdownMenuGroup core contract: shared by iOS and Android. */
export interface DropdownMenuGroupCoreProps extends AstryxSharedBaseProps {
  /** Non-interactive heading content shown above the rows and used as the group's accessible name. Omit for an unnamed group; place controls in DropdownMenu header or footer. */
  title?: string;
  /** The grouped rows: DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioGroup, or DropdownMenuSubMenu. */
  children?: React.ReactNode;
  /** `list` (default): one row per item. `row`: the items side by side as icon-only actions named by their labels — a system menu shows UIKit’s small elements (`preferredElementSize = .small`, iOS 16+), the drawn menu a row of icon cells. Give each item an `icon` or a `glyph`. */
  layout?: 'list' | 'row';
}

export const DROPDOWN_MENU_GROUP_CONTRACT: ContractData = {
  name: 'DropdownMenuGroup',
  baseTarget: 'root',
  core: {
    title: {kind: 'string', required: false},
    children: {kind: 'content', required: false},
    layout: {kind: 'enum', required: false, values: ['list', 'row']},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: ['layout'],
  typeOverrides: [],
};
