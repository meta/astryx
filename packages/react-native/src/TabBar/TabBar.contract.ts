// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/TabList/TabList.doc.mjs by A §1.2
// Core has no app-drawn tab bar; lab TabBar is its web counterpart, and
// the API takes lab's shape: TabBarItem children, `value` / `onChange`, `onReselect`, `moreValue`. The tab bar an app
// draws with any router (or none), on the chrome glass (the floating pill is its own look): `layout` pill (a centred
// pill with the accessory circle beside it) or system (spanning the width); badges; `minimize` with the screen's scroll
// (iOS 26's tabBarMinimizeBehavior, drawn: the pill shrinks to the selected tab and the bottom accessory moves inline;
// Android hides the bar on scroll); a `bottomAccessory` (iOS 26's UITabAccessory). Core TabList's vocabulary names the parts (a tab list, tabs, the selected one). The `items` /
// `selectedKey` / `onSelect` form is the earlier API, deprecated for one minor.
// web-only, not offered here: TabBarItem panelId (no panel element to point at on a phone screen), aria-label and
//   aria-labelledby (label names the tab list), TabBarMoreList (the More list is the app's screen)
// diverges from upstream: onLongPress, layout, minimize, accessory (an IconButton),
//   accessoryEdge, bottomAccessory, placement, isVisible, onHeightChange, dot and tabsId are React Native additions
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {OneOfPress} from '../internal/pressProps';
import type {IconName} from '../icons/registry';
import type {ChromeScroll} from '../platform/chromeScroll';
import type {ColorValue} from 'react-native';

/**
 * One tab of the bar in the earlier `items` form (TabBar's `items`; the router's drawn bar builds these). The package
 * root also exports it as the type `TabBarItem` (deprecated: `<TabBarItem>` children replace the `items` array).
 */
export interface TabBarItemData {
  /** The tab's stable key: `selectedKey` names it and `onSelect` returns it (a route's key or name). */
  key: string;
  /** The tab's word, under its glyph (and its name for screen readers). */
  label: string;
  /** The tab's spoken name in place of `label` (keep the label's words in it). */
  accessibilityLabel?: string;
  icon: IconName;
  /** A badge on the glyph: `"dot"` (something new; never a number) or a count. */
  badge?: 'dot' | number;
  /** The badge's words for screen readers, read as the tab's value (a dot defaults to the catalog word for new). */
  badgeLabel?: string;
  isDisabled?: boolean;
  /** The tab's test id (default `<bar id>-tab-<key>`; apps use their own, `tab-library`). */
  id?: string;
  /** The dot's test id (`activity-unread`). */
  badgeId?: string;
  /**
   * The badge's fill (UITabBarItem `badgeColor`, Material's BadgeDrawable background): default systemRed on iOS, the
   * theme's error colour on Android. A theme token keeps it in the app's palette (a cart count in the accent).
   */
  badgeColor?: ColorValue;
  /** The badge's words (UIKit's badge text colour, BadgeDrawable's text): default white on iOS, the theme's on-error on Android. Keep them ≥ 4.5:1 on the fill. */
  badgeTextColor?: ColorValue;
}

/** One tab, as `<TabBarItem>` children of TabBar declare it (lab TabBar's TabBarItem, plus React Native's own fields). */
export interface TabBarItemProps {
  /** Identifies the tab in `value`, `onChange`, `onReselect` and `onLongPress`. */
  value: string;
  /** The tab's name, shown under its icon (and its name for screen readers). Keep it to one short word. */
  label: string;
  /** The tab's icon: an icon name, or an `<Icon />` (the bar sets its size and colour unless the element sets them). */
  icon: IconName | React.ReactElement;
  /** The icon while the tab is selected (its filled variant). Defaults to `icon`. */
  selectedIcon?: IconName | React.ReactElement;
  /**
   * A badge over the icon's top trailing corner: a count, or a short string ("!"). `"dot"` draws the empty badge
   * (something new, no words). Omit it, or pass an empty string or 0, for none.
   */
  badge?: string | number;
  /** What screen readers read for the badge after the label ("3 unread"); defaults to the badge itself (a dot: the catalog word for new). */
  badgeLabel?: string;
  /** Disables the tab: dimmed, never chosen. */
  'aria-disabled'?: boolean | 'true' | 'false';
  /** The tab's spoken name in place of `label` (keep the label's words in it). */
  accessibilityLabel?: string;
  /** The tab's test id (default `<bar id>-tab-<value>`). */
  id?: string;
  /** The badge's test id. */
  badgeId?: string;
  /** The badge's fill (UITabBarItem `badgeColor`, Material's BadgeDrawable background): default systemRed on iOS, the theme's error colour on Android. */
  badgeColor?: ColorValue;
  /** The badge's words (default white on iOS, the theme's on-error on Android). Keep them ≥ 4.5:1 on the fill. */
  badgeTextColor?: ColorValue;
}

/** How a dot badge draws (default: an unread dot of 10 pt, the accent, a 1.5 pt surface ring, its top trailing corner on the glyph's, then 3 pt right and 1 pt up). */
export interface TabBarDotStyle {
  /** `info` (default: the IconBadge dot) or `accent` (the theme's accent). */
  tone?: 'info' | 'accent';
  /** Diameter in pt, the ring included. */
  size?: number;
  /** A ring in the surface colour so the dot shows on glass (pt). */
  ring?: number;
  /** Offset (pt; x toward the trailing edge, y down) of the dot, whose top trailing corner starts on the glyph's. */
  offset?: {x: number; y: number};
}

/** A named screen-reader action (VoiceOver's actions rotor, TalkBack's actions menu). */
export interface TabBarAccessoryAction {
  /** Stable name (`ask`). */
  name: string;
  /** What it is called ("Ask the agent"). */
  label: string;
  onAction: () => void;
}

/** The circle beside the pill (a Create "+"), as an object: one action, not a tab. TabBar's `accessory` now takes an `<IconButton>`; this form is deprecated (removed in 0.2.0). */
export type TabBarAccessory = TabBarAccessoryFields & OneOfPress;

/** The accessory's fields besides its press (`onClick` or `onPress`, the same press). */
export interface TabBarAccessoryFields {
  /** Its name for screen readers (and its large-content title). */
  label: string;
  icon: IconName;
  /** A hold on the accessory button. */
  onLongPress?: () => void;
  /** What a press does, spoken after the name ("Hold to ask the agent"). */
  accessibilityHint?: string;
  /** Named actions for screen readers (the hold's action, reachable without a hold). */
  accessibilityActions?: TabBarAccessoryAction[];
  /** Its test id (default `<bar id>-accessory`; `create`). */
  id?: string;
}

/**
 * When the bar minimizes with the screen's scroll: `never` (default) or `onScrollDown` (as the content scrolls down).
 * `onScrollUp` (as it scrolls up) still works and is deprecated (removed in 0.2.0).
 */
export type TabBarMinimize = 'never' | 'onScrollDown' | 'onScrollUp';

/**
 * TabBar core contract: shared by iOS and Android. Name the tabs with `<TabBarItem>` children and `value` / `onChange`;
 * the earlier `items` / `selectedKey` / `onSelect` form still draws the same bar (deprecated).
 */
export interface TabBarCoreProps extends AstryxSharedBaseProps {
  /** The tabs: `<TabBarItem>` elements, in order, as direct children. With more than five, the bar shows the first four and a More tab that holds the rest. */
  children?: React.ReactNode;
  /** The selected tab's value. */
  value?: string;
  /** Called with a tab's value when a different tab is chosen. */
  onChange?: (value: string) => void;
  /** Called with the selected tab's value when it is chosen again: scroll its screen to the top, or return its stack to the root, as iOS does. */
  onReselect?: (value: string) => void;
  /**
   * The More tab's value, with more than five tabs. Choosing More calls `onChange` with it (and `onReselect` while More
   * holds a tab, to return to its list); More reads as selected while `value` is `moreValue` or any tab past the fourth.
   * The app shows the list of the remaining tabs while `value` is `moreValue`. Default `'more'`.
   */
  moreValue?: string;
  /** The tab list's name for screen readers. Default: "Tabs" in the reader's language. */
  label?: string;
  /** iOS: `pill` (default; a centred pill of tabs, the accessory a circle beside it) or `system` (the pill spans the width, the tabs share it). Android draws Material 3's navigation bar for both. */
  layout?: 'pill' | 'system';
  /**
   * The action beside the pill: an `<IconButton>` (its `icon`, `label` and `onClick`), drawn as the bar's glass circle
   * in the same glass group (iOS) or as a floating action button (Android). The object form (`{label, icon, onClick}`,
   * TabBarAccessory) still works and is deprecated (removed in 0.2.0).
   */
  accessory?: React.ReactElement | TabBarAccessory;
  /** Which edge the accessory sits at: `end` (default) or `start` (a left-handed setting). The pill stays centred. */
  accessoryEdge?: 'start' | 'end';
  /** Content the bar carries above itself (a BottomAccessory: a mini player), inline beside the minimized bar. */
  bottomAccessory?: React.ReactNode;
  /**
   * Minimize with the screen's scroll (`useChromeScroll`), `onScrollDown`: iOS shrinks the pill to the selected tab (a press on it
   * expands the bar), the bottom accessory moving inline; Android slides the bar away (back on the way up). Never while a
   * screen reader runs. Default `never`.
   */
  minimize?: TabBarMinimize;
  /** The scroll source to follow. Default: the screen's (`useChromeScroll()`: the nearest ChromeScrollProvider's). */
  scrollSource?: ChromeScroll;
  /** `screen` (default): laid over the bottom of its parent, clear of the home indicator (the content scrolls under it). `inline`: in the layout flow, no safe area (a story, a sheet's foot). */
  placement?: 'screen' | 'inline';
  /** False slides the bar away (while a viewer has the screen or a search runs). Under Reduce Motion it fades. Default true. */
  isVisible?: boolean;
  /** Called with how far the bar reaches up from its parent's bottom edge (its height, its accessory and its foot inset), for content clearance. */
  onHeightChange?: (height: number) => void;
  /** Called with a tab's value when it is held (a router's `tabLongPress`: a menu of the tab's recent places). */
  onLongPress?: (value: string) => void;
  /** How dot badges draw (default: the IconBadge dot). */
  dot?: TabBarDotStyle;
  /** The tab list's (the pill's) test id (default `<bar id>-tabs`; an app's own: `floating-tab-pill`). */
  tabsId?: string;
  /** @deprecated Pass the tabs as `<TabBarItem>` children. Removed in 0.2.0. */
  items?: TabBarItemData[];
  /** @deprecated Renamed `value`. Removed in 0.2.0. */
  selectedKey?: string;
  /** @deprecated Use `onChange` (a different tab) and `onReselect` (the selected tab again). Removed in 0.2.0. */
  onSelect?: (key: string) => void;
}

export const TAB_BAR_CONTRACT: ContractData = {
  name: 'TabBar',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    value: {kind: 'string', required: false},
    onChange: {kind: 'fn', required: false},
    onReselect: {kind: 'fn', required: false},
    moreValue: {kind: 'string', required: false, default: 'more'},
    items: {kind: 'array', required: false},
    selectedKey: {kind: 'string', required: false},
    onSelect: {kind: 'fn', required: false},
    label: {kind: 'string', required: false},
    layout: {
      kind: 'enum',
      required: false,
      values: ['pill', 'system'],
      default: 'pill',
    },
    accessory: {kind: 'named', required: false},
    accessoryEdge: {
      kind: 'enum',
      required: false,
      values: ['start', 'end'],
      default: 'end',
    },
    bottomAccessory: {kind: 'content', required: false},
    minimize: {
      kind: 'enum',
      required: false,
      values: ['never', 'onScrollDown', 'onScrollUp'],
      default: 'never',
    },
    scrollSource: {kind: 'named', required: false},
    placement: {
      kind: 'enum',
      required: false,
      values: ['screen', 'inline'],
      default: 'screen',
    },
    isVisible: {kind: 'boolean', required: false, default: true},
    onHeightChange: {kind: 'fn', required: false},
    onLongPress: {kind: 'fn', required: false},
    dot: {kind: 'named', required: false},
    tabsId: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
