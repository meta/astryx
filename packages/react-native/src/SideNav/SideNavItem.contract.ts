// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SideNav/SideNavItem.doc.mjs) with this library's additions (./SideNavItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (web link component)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// library additions (core does not document them; offered on iOS and Android): onPress
// type overrides:
//   collapsible (doc type replaced by `{ defaultIsCollapsed?: boolean; isCollapsed?: boolean; onCollapsedChange?: (isCollapsed: boolean) => void }`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** SideNavItem core contract: shared by iOS and Android. */
export interface SideNavItemCoreProps extends AstryxSharedBaseProps {
  /** Item label. */
  label: string;
  /** Icon displayed in the outline (unselected) variant. See `astryx docs icons` for valid semantic names. */
  icon?: IconName;
  /** Icon displayed when the item is selected (filled variant). See `astryx docs icons` for valid semantic names. */
  selectedIcon?: IconName;
  /** Marks this item as the current page. */
  isSelected?: boolean;
  /** Disabled state. */
  isDisabled?: boolean;
  /** Navigation URL. */
  href?: string;
  /** Click handler. */
  onClick?: () => void;
  /** Passive right-side content only (badges, counts). Interactive controls go in actions. */
  endContent?: React.ReactNode;
  /** Row-level secondary controls (icon buttons, menus) rendered as siblings of the primary element at the trailing edge of the row: after the expand/collapse toggle, before any nested children in DOM and focus order. Each control owns its accessible name and behavior. Controls inherit the row control size through SizeContext, so an unsized icon button matches the built-in expand/collapse toggle; an explicit size still wins. Hidden while the SideNav rail is collapsed. Use endContent for passive content (badges, counts); use actions for anything interactive. */
  actions?: React.ReactNode;
  /** Sub-items for nesting. Nested items span the full width of the nav list, like top-level items; their content is indented one step per nesting level. */
  children?: React.ReactNode;
  /** Enables collapse behavior for items with children. Pass true for uncontrolled (starts expanded), or an object for controlled mode. */
  collapsible?: {
    defaultIsCollapsed?: boolean;
    isCollapsed?: boolean;
    onCollapsedChange?: (arg0: boolean) => void;
  };
  /** Size variant for the nav item row. */
  size?: 'sm' | 'md' | 'lg';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

export const SIDE_NAV_ITEM_CONTRACT: ContractData = {
  name: 'SideNavItem',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    icon: {kind: 'icon', required: false},
    selectedIcon: {kind: 'icon', required: false},
    isSelected: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    href: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    endContent: {kind: 'content', required: false},
    actions: {kind: 'content', required: false},
    children: {kind: 'content', required: false},
    collapsible: {kind: 'record', required: false, default: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['as'],
  divergesFromUpstream: ['onPress'],
  typeOverrides: ['collapsible'],
};
