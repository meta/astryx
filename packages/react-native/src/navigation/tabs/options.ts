// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Tabs screen options. `render="system"` maps them onto the native tab bar (same names); `render="drawn"`
 * hands them to the app's `tabBar`. `tabBarStyle`, `tabBarItemStyle`, `tabBarLabelStyle` and `tabBarBackground` are
 * drawn-mode only; sceneStyleInterpolator, transitionSpec and left/right tab bar positions are not planned.
 */
import type React from 'react';
import type {ColorValue, StyleProp, TextStyle, ViewStyle} from 'react-native';
import type {NavigationIcon} from '../stack/options';

export type TabBarIconProps = {
  focused: boolean;
  color: string | undefined;
  size: number;
};

export type TabsOptions = {
  title?: string;
  tabBarLabel?: string;
  /** Option data (`{sf}`, `{glyph}`, `{image}`) for both modes; a render function only in drawn mode. */
  tabBarIcon?: NavigationIcon | ((props: TabBarIconProps) => React.ReactNode);
  tabBarBadge?: string | number;
  /**
   * The badge's fill: default systemRed on iOS, the theme's error colour on Android. Use a theme token to keep a quiet
   * count in the app's palette (a cart in the accent); keep `tabBarBadgeTextColor` ≥ 4.5:1 on it. Drawn tabs draw it
   * now; the system tab bar maps it to UITabBarItem `badgeColor` / Material's BadgeDrawable from AstryxTabScreen
   * revision 7 (until then it ignores it).
   */
  tabBarBadgeColor?: ColorValue;
  /** The badge's words: default white on iOS, the theme's on-error on Android (the same revision note). */
  tabBarBadgeTextColor?: ColorValue;
  tabBarAccessibilityLabel?: string;
  tabBarButtonTestID?: string;
  /** `search`: iOS 26's floating search tab. */
  tabBarRole?: 'default' | 'search';
  tabBarMinimizeBehavior?:
    'automatic' | 'never' | 'onScrollDown' | 'onScrollUp';
  /**
   * The accessory above the tab bar (iOS 26 `UITabAccessory`; a docked view elsewhere), told its placement. Drawn render:
   * the tab bar draws it once, on the drawn accessory surface (the content draws no surface of its own).
   */
  bottomAccessory?: (props: {
    placement: 'expanded' | 'inline';
  }) => React.ReactNode;
  /**
   * true: hide iOS 26's own glass around the bottom accessory (UIKit's platter and its press bloom) while the accessory's
   * content stays mounted, in place and touchable — e.g. while a mini player's drag grows a panel out of it. UIKit has no
   * public way to hide only that glass, so the system tabs take the accessory out of the tab bar while its content stays
   * mounted, on screen where it was (the tabs keep their bottom inset); false puts it back. Set it when the drag starts,
   * clear it when the panel has closed. Like `bottomAccessory` it is read from the focused tab's options: set it in
   * `screenOptions` so a tab switch mid-drag keeps it. System render: iOS 26 only (AstryxTabAccessory revision 4; an older
   * binary keeps the glass; Android's system accessory has no glass to hide). Drawn render: the drawn accessory's surface
   * goes, its content keeps its size and place.
   */
  bottomAccessoryChromeHidden?: boolean;
  /** false: pressing this tab does not select it (static: a system tab bar cannot wait for JS). */
  tabBarSelectionEnabled?: boolean;
  /** Pressing the selected tab again: pop its stack to the root, then scroll to top (default), or nothing. */
  tabBarRepeatedPressBehavior?: 'popToTopThenScrollToTop' | 'none';
  /** Leaving this tab pops the stack inside it to its root. */
  popToTopOnBlur?: boolean;
  /** false: render this tab before it is first visited. Default true (lazy). */
  lazy?: boolean;
  /** The selected item's tint (default: the theme's accent; the system bar used system blue / Material's before). */
  tabBarActiveTintColor?: ColorValue;
  /** The other items' tint (default: the theme's secondary text). */
  tabBarInactiveTintColor?: ColorValue;
  tabBarHidden?: boolean;
  /** iPad: tab bar or sidebar. */
  tabBarControllerMode?: 'automatic' | 'tabBar' | 'tabSidebar';
  /**
   * `disabled` keeps the bars horizontal while this tab is selected where iOS 27.1 would present them vertically
   * (iPhone Duo and other windows that resize while the app runs); for a tab holding a stack, set the stack screens'
   * option instead (the stack's top screen answers). A stable choice, default `automatic`. System render only: the
   * drawn tab bar ignores it until a drawn vertical rail exists.
   */
  verticalBarBehavior?: 'automatic' | 'disabled';
  /** Drawn mode only. */
  tabBarStyle?: StyleProp<ViewStyle>;
  tabBarItemStyle?: StyleProp<ViewStyle>;
  tabBarLabelStyle?: StyleProp<TextStyle>;
  tabBarBackground?: () => React.ReactNode;
};
