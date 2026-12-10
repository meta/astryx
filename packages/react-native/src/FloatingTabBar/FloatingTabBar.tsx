// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingTabBar — deprecated (removed in 0.2.0): TabBar's pill layout under its first name (TabBar generalises it; every prop here is
 * TabBar's and behaves the same). An app-drawn tab bar: a centred pill of tabs with an optional accessory circle (a Create "+")
 * beside it, one group at the foot of the screen.
 * @input items (key, label, icon, badge "dot" or a count, badgeLabel, isDisabled), selectedKey, onSelect, label,
 *   accessory (label, icon, onClick), accessoryEdge, placement ("screen", "inline"), isVisible, onHeightChange;
 *   id/isHidden
 * @output iOS: a 62 pt glass pill of tabs (glyph over a 10 pt label; the selected tab on a pressed-overlay capsule, in
 *   the neutral icon colour), centred, with the accessory as a 62 pt glass circle at one edge. Android: Material 3's
 *   navigation bar (equal tabs, the selected glyph in a neutral active indicator) with the accessory as a floating
 *   action button above its end. A tab list named by `label`: tabs with the selected state, a badge read as the tab's
 *   value; on iOS each tab and the accessory show the large content viewer (the label keeps its size, as the system
 *   bar's does)
 * @position the foot of a screen (`placement="screen"`: laid over its parent's bottom, clear of the home indicator, the
 *   content scrolling under it; a tab navigator's `tabBar` render prop can return it), or in flow (`inline`)
 * RN/system control: none fits. UITabBar (a router's native tabs) cannot hold a separate circle beside the pill,
 *   minimizes on scroll and badges only with text; so the app draws the bar on the library's chrome glass
 *   (`GlassSurface`: the tabs and the glyph inside the glass where the platform has its glass view, so the glass responds
 *   to presses), the pill and the circle in one `GlassGroup` (the platform's glass container, iOS 26
 *   UIGlassContainerEffect: their glass blends where they meet), as a SwiftUI app does with a GlassEffectContainer.
 *   Android: Material 3's NavigationBar pattern, drawn (not bridged).
 * Composition: each tab and the accessory press through the library's Pressable (the press controller). Hiding
 *   (`isVisible={false}`) slides the bar down on the native driver (fades under Reduce Motion); it never minimizes.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {TabBar} from '../TabBar/TabBar';
import type {FloatingTabBarCoreProps} from './FloatingTabBar.contract';

export type FloatingTabBarProps = FloatingTabBarCoreProps & RNBaseProps;

/**
 * @deprecated TabBar draws the same floating pill (the same props: `items` there is deprecated too, in favour of
 * `<TabBarItem>` children with `value` / `onChange`). Removed in 0.2.0.
 */
export function FloatingTabBar({
  ...base
}: FloatingTabBarProps): React.JSX.Element {
  // The base props (tagged by the inspector) pass on to TabBar, which draws on the same host.
  useInspectable('FloatingTabBar', base);
  return <TabBar {...base} />;
}

FloatingTabBar.astryxPart = 'FloatingTabBar';
