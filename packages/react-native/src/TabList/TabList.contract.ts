// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TabList/TabList.doc.mjs) with this library's additions (./TabList.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   role (web accessibility attribute)
//   xstyle (web styling input)
// diverges from upstream:
//   overflow (library value 'menu': tabs that do not fit move into a trailing More menu, the selected tab always staying in the row)
// library values added after core’s:
//   overflow (menu)
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** TabList core contract: shared by iOS and Android. */
export interface TabListCoreProps extends AstryxSharedBaseProps {
  /** The currently selected tab value. */
  value: string;
  /** Callback fired when a tab is selected. */
  onChange: (value: string) => void;
  /** Size variant applied to all child tabs. */
  size?: 'sm' | 'md' | 'lg';
  /** Layout mode for tab sizing. 'hug': each tab hugs its content width. 'fill': tabs stretch equally to fill the container width. */
  layout?: 'hug' | 'fill';
  /** Whether to show a bottom border divider under the tab list. */
  hasDivider?: boolean;
  /** Makes the tab strip escape its parent's container padding, extending to the container's content edges (cancels the nearest padded Layout container's --container-padding-* custom properties with negative margins). The inner strip pads back by the portion of the container inset that is not already supplied by the first or last tab stop, keeping edge labels aligned while a hasDivider underline spans the full content width. Matches Divider's isFullBleed: inline (start/end) edges only; block-edge docking stays with the surrounding layout. */
  isFullBleed?: boolean;
  /** What happens when the tabs are wider than the strip. 'auto' lets the component choose, which today always scrolls. 'scroll' scrolls the tabs horizontally, with edge fades and arrow affordances for pointers that can hover. 'visible' turns overflow handling off and lets the tabs spill out of the strip. The selected tab is always scrolled back into view. */
  overflow?: 'auto' | 'scroll' | 'visible' | 'menu';
  /** Tab and TabMenu items to render inside the strip. */
  children: React.ReactNode;
}

export const TAB_LIST_CONTRACT: ContractData = {
  name: 'TabList',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: true},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    layout: {
      kind: 'enum',
      required: false,
      values: ['hug', 'fill'],
      default: 'hug',
    },
    hasDivider: {kind: 'boolean', required: false, default: false},
    isFullBleed: {kind: 'boolean', required: false, default: false},
    overflow: {
      kind: 'enum',
      required: false,
      values: ['auto', 'scroll', 'visible', 'menu'],
      default: 'auto',
    },
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['role', 'xstyle'],
  divergesFromUpstream: ['overflow'],
  typeOverrides: [],
};
