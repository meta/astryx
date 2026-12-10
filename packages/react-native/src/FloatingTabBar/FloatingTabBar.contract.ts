// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/TabList/TabList.doc.mjs by A §1.2
// Core has no app-drawn floating tab bar. A centred pill of tabs with an
// optional accessory circle (a Create "+") beside it as one group, as an iOS 26 app draws when the system tab bar cannot
// hold a separate circle: the system bar's sizes (a 62 pt pill, a 10 pt label under each glyph, the selected tab on a
// pressed-overlay capsule) on the platform's glass. Android draws Material 3's navigation bar with the accessory as a
// floating action button. Core TabList's vocabulary names the parts (a tab list, tabs, the selected one).
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {OneOfPress} from '../internal/pressProps';
import type {IconName} from '../icons/registry';

/** @deprecated FloatingTabBar is deprecated: TabBar takes `<TabBarItem>` children. Removed in 0.2.0. One tab of the bar. */
export interface FloatingTabBarItem {
  /** The tab's stable key: `selectedKey` names it and `onSelect` returns it. */
  key: string;
  /** The tab's word, under its glyph (and its name for screen readers). */
  label: string;
  icon: IconName;
  /** A badge on the glyph: `"dot"` (something new; never a number) or a count. */
  badge?: 'dot' | number;
  /** The badge's words for screen readers, read as the tab's value (a dot defaults to the catalog word for new). */
  badgeLabel?: string;
  isDisabled?: boolean;
}

/** @deprecated FloatingTabBar is deprecated: TabBar's `accessory` (TabBarAccessory). Removed in 0.2.0. The circle beside the pill. */
export type FloatingTabBarAccessory = {
  /** Its name for screen readers (and its large-content title). */
  label: string;
  icon: IconName;
  /** Its press: `onClick` or `onPress`, the same press (`onPress` runs when both are given). */
} & OneOfPress;

/** @deprecated FloatingTabBar is deprecated: use TabBar. Removed in 0.2.0. FloatingTabBar core contract: shared by iOS and Android. */
export interface FloatingTabBarCoreProps extends AstryxSharedBaseProps {
  /** The tabs, in order (two to five). */
  items: FloatingTabBarItem[];
  /** The selected tab's key. */
  selectedKey: string;
  /** Called with a tab's key when it is chosen (also when the selected tab is chosen again: scroll to top, pop to root). */
  onSelect: (key: string) => void;
  /** The tab list's name for screen readers. */
  label: string;
  /** The circle beside the pill, in the same glass group (iOS) or as a floating action button (Android). */
  accessory?: FloatingTabBarAccessory;
  /** Which edge the accessory sits at: `end` (default) or `start` (a left-handed setting). The pill stays centred. */
  accessoryEdge?: 'start' | 'end';
  /** `screen` (default): laid over the bottom of its parent, clear of the home indicator (the content scrolls under it). `inline`: in the layout flow, no safe area (a story, a sheet's foot). */
  placement?: 'screen' | 'inline';
  /** False slides the bar away (while a viewer has the screen or a search runs); it never minimizes. Under Reduce Motion it fades. Default true. */
  isVisible?: boolean;
  /** Called with how far the bar reaches up from its parent's bottom edge (its height plus its foot inset), for content clearance. */
  onHeightChange?: (height: number) => void;
  /** The pill's test id (default `<bar id>-tabs`; an app's own: `floating-tab-pill`). */
  tabsId?: string;
}

export const FLOATING_TAB_BAR_CONTRACT: ContractData = {
  name: 'FloatingTabBar',
  baseTarget: 'root',
  core: {
    items: {kind: 'array', required: true},
    selectedKey: {kind: 'string', required: true},
    onSelect: {kind: 'fn', required: true},
    label: {kind: 'string', required: true},
    accessory: {kind: 'named', required: false},
    accessoryEdge: {
      kind: 'enum',
      required: false,
      values: ['start', 'end'],
      default: 'end',
    },
    placement: {
      kind: 'enum',
      required: false,
      values: ['screen', 'inline'],
      default: 'screen',
    },
    isVisible: {kind: 'boolean', required: false, default: true},
    onHeightChange: {kind: 'fn', required: false},
    tabsId: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
