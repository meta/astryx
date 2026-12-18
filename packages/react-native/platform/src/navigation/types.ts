// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigation hosts' contract as TypeScript (the navigation design §3.6): the props and events of `AstryxStackHost`/
 * `AstryxStackScreen` (lane L1a's codegen specs, src/specs/navigation, carry the same names and defaults) and of the tabs
 * host `AstryxTabsHost`/`AstryxTabScreen`/`AstryxTabAccessory` (the codegen specs, same names and defaults). Plain types, shared with core's `/testing`. Re-exported by `…/navigation`.
 */
import type React from 'react';
import type {
  ColorValue,
  HostComponent,
  NativeSyntheticEvent,
  ProcessedColorValue,
  ViewProps,
} from 'react-native';

/**
 * An icon as option data: an SF Symbol name, an Astryx glyph name, or an image URI (first present wins); `scene` is the
 * glyph's drawing as a `VectorScene` (wire version 1) JSON the router adds for a built-in glyph the theme draws as paths,
 * so a native bar draws it itself (stack screen revision 8, tab screen revision 3).
 */
export type NavigationIcon = {
  sf?: string;
  glyph?: string;
  image?: string;
  scene?: string;
};

/** One native bar item (§3.3); `id` routes `onBarItemPress` and keeps menus/badges with the right item. */
export type NativeBarItem = {
  id: string;
  kind: 'button' | 'menu' | 'spacer' | 'flexibleSpacer' | 'status';
  title?: string;
  /** A `status` item's second line. */
  subtitle?: string;
  icon?: NavigationIcon;
  accessibilityLabel?: string;
  /** VoiceOver's hint: what a press does. */
  accessibilityHint?: string;
  prominent?: boolean;
  badge?: string;
  /** A dot badge (wins over `badge`); iOS 26. */
  badgeIndicator?: boolean;
  /** The badge's spoken text (the item's accessibility value). */
  badgeLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  /** UIKit's default is true; the router always sends it. */
  sharesBackground?: boolean;
  hidesSharedBackground?: boolean;
  /** An `AstryxMenuSpec` as JSON — `{version: 1, items}`, the system menu's tree ('' = none). */
  menu?: string;
  /** Whether the item joins the system's vertical bar (iOS 27.1); UIKit never shows a title-only item or a custom view
   *  vertically. */
  axis?: 'automatic' | 'horizontalOnly' | 'verticalPreferred';
  /** What overflows into the bar's menu first when space is short (iOS 27). */
  visibilityPriority?: 'standard' | 'low' | 'high';
};

/**
 * AstryxMenuSpec v1: the menu tree a bar item's `menu` and `headerTitleMenu` carry as JSON — read by
 * the platform's shared menu builder (the system menu's). A row with `items` is a submenu (with `inline`, a section shown
 * in place between dividers); `checked` shows a checkmark. Another `version` builds no menu on this binary.
 */
export type AstryxMenuSpecRow = {
  id: string;
  title: string;
  subtitle?: string;
  icon?: NavigationIcon;
  destructive?: boolean;
  disabled?: boolean;
  checked?: boolean;
  inline?: boolean;
  items?: readonly AstryxMenuSpecRow[];
};
export type AstryxMenuSpec = {
  version: 1;
  title?: string;
  items: readonly AstryxMenuSpecRow[];
};

/** The large title's `fontSize` scales with Dynamic Type natively; the inline title's keeps its size (as the system's). */
export type NativeTitleStyle = {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: ProcessedColorValue | ColorValue | null;
};
export type ScrollEdgeEffect = 'automatic' | 'soft' | 'hard' | 'hidden';

/**
 * The edge where the system places a screen's vertical bar (iOS 27.1): `none` where it places none — below iOS 27.1,
 * in a window pose without one, and for a `verticalBarBehavior: 'disabled'` screen, whose bars are horizontal (the
 * trait follows the placement, measured on the iPhone Duo simulator). Placement, not visibility: a bar hidden for the
 * moment keeps its edge (the SDK's own wording). The insets are the truth of the room a bar takes.
 */
export type VerticalBarEdge = 'none' | 'leading' | 'trailing';

export type ScreenInsetsEvent = {
  routeKey: string;
  width: number;
  height: number;
  insets: {top: number; right: number; bottom: number; left: number};
  /**
   * The navigation bar's bottom edge in WINDOW coordinates, 0 with the bar hidden (stack screen revision 4; absent
   * before). Compare it in window coordinates only: a consumer whose root is not at the window's origin (a namespaced
   * runtime's surface inside the app) subtracts its root's window offset first.
   */
  topBarBottom?: number;
  /** Absent from a binary that predates it (read it as `none`; stack screen revision 9, tab screen revision 4). */
  verticalBarEdge?: VerticalBarEdge;
};

export type NativeEvent<T> = (event: NativeSyntheticEvent<T>) => void;

export type StackHostNativeProps = ViewProps & {
  navigatorKey: string;
  canPop: boolean;
  swipeEnabled: boolean;
  backEnabled: boolean;
  /** No route above the root guards its removal: a system tab re-select may pop to the root natively. */
  popToRootEnabled: boolean;
  /** The navigation controller's interface style ('unspecified' follows the system); the router sets it from the theme. */
  colorScheme?: 'unspecified' | 'light' | 'dark';
  estimatedWidth?: number;
  estimatedHeight?: number;
  onWillShow?: NativeEvent<{
    navigatorKey: string;
    routeKey: string;
    animated: boolean;
  }>;
  onDidShow?: NativeEvent<{
    navigatorKey: string;
    routeKey: string;
    animated: boolean;
  }>;
  onNativePop?: NativeEvent<{navigatorKey: string; keys: string[]}>;
  onGestureCancel?: NativeEvent<{navigatorKey: string; routeKey: string}>;
  /** A native pop starts on the leaving top screen, before its transition (AstryxStackHost revision 3). */
  onPopStart?: NativeEvent<{
    navigatorKey: string;
    routeKey: string;
    source: 'gesture' | 'key' | 'button';
  }>;
  onScreenDismissed?: NativeEvent<{navigatorKey: string; routeKey: string}>;
  /**
   * The back button or VoiceOver escape while the top screen prevents removal (depth > 1, !canPop): the router asks it.
   * `reselect`: the tab holding this stack was re-selected while `popToRootEnabled` is false (JS runs popToTop).
   */
  onBackPrevented?: NativeEvent<{
    navigatorKey: string;
    routeKey: string;
    source: 'button' | 'escape' | 'reselect';
  }>;
};

export type StackScreenNativeProps = ViewProps & {
  routeKey: string;
  active: boolean;
  /** The keyed chrome-scroll source's `nativeID` (this screen's scroll target); absent = the first vertical scroll view. */
  scrollViewNativeID?: string;
  title?: string;
  headerShown?: boolean;
  headerTransparent?: boolean;
  headerLargeTitleEnabled?: boolean;
  /** (StackScreen revision 17) The large title in the bar row instead of under it (the composed header's `heading`). */
  headerLargeTitleInRow?: boolean;
  headerSubtitle?: string;
  headerLargeSubtitle?: string;
  /** Absent: UIKit's default (the previous title or "Back"); '': the chevron only. */
  headerBackTitle?: string;
  headerBackVisible?: boolean;
  headerBackButtonDisplayMode?: 'default' | 'generic' | 'minimal';
  headerBackButtonMenuEnabled?: boolean;
  headerTintColor?: ColorValue;
  headerTitleStyle?: NativeTitleStyle;
  headerLargeTitleStyle?: NativeTitleStyle;
  headerShadowVisible?: boolean;
  /** `backgroundColor`: an opaque bar in that colour (replaces Liquid Glass on iOS 26); `headerTransparent` wins. */
  headerStyle?: {backgroundColor?: ColorValue};
  headerLeftItems?: readonly NativeBarItem[];
  headerRightItems?: readonly NativeBarItem[];
  /** The title's menu: an `AstryxMenuSpec` as JSON ('' = none). */
  headerTitleMenu?: string;
  /**
   * (revision 13) The screen's native UISearchController; absent = none (a screen that drops it tears it down). The
   * router sends it on iOS under render="system" to a binary at revision 13 or later, else draws its own field.
   */
  headerSearchBarOptions?: NativeSearchBarOptions;
  toolbarItems?: readonly NativeBarItem[];
  /** Default false. */
  toolbarShown?: boolean;
  /** Default false: the toolbar hides on a downward scroll of the content and comes back on an upward one, at the top or end. */
  toolbarHidesOnScroll?: boolean;
  /** Default false: hides the tab bar while this screen is on top (UIKit's hidesBottomBarWhenPushed, read at the push). */
  hidesTabBarWhenPushed?: boolean;
  scrollEdgeEffects?: {top?: ScrollEdgeEffect; bottom?: ScrollEdgeEffect};
  gestureEnabled?: boolean;
  /** Default false: the ported full-width pan below iOS 26 only (the iOS 26 content pop follows `gestureEnabled`). */
  fullScreenGestureEnabled?: boolean;
  animation?: 'default' | 'fade' | 'none';
  animationTypeForReplace?: 'push' | 'pop';
  /** (Android, revision 12) The back gesture's preview: `shrink` shrinks the screen over the one under it. */
  backPreview?: 'default' | 'shrink';
  /** First layout size: the screen's estimate, else the host's, else the window's (the navigator picks). */
  estimatedWidth?: number;
  estimatedHeight?: number;
  /** The screen's own light/dark while it is on top (its bar, status/navigation bars, background, presented surfaces); unset follows the host. */
  appearance?: 'unspecified' | 'light' | 'dark';
  statusBarStyle?: 'auto' | 'light' | 'dark';
  statusBarHidden?: boolean;
  statusBarAnimation?: 'none' | 'fade' | 'slide';
  autoHideHomeIndicator?: boolean;
  /** `disabled` keeps this screen's bars horizontal where iOS 27.1 would present them vertically; a stable per-screen
   *  choice (a fullscreen player, a calculator), never toggled with the screen's state. Default `automatic`. */
  verticalBarBehavior?: 'automatic' | 'disabled';
  /** When the tab bar shares the vertical bar and space is short: what compresses first (iOS 27.1). */
  verticalBarCompression?: 'automatic' | 'prefersBarItems' | 'prefersTabBar';
  /** Edges whose controller safe area pads the screen in its shadow node (same commit as its size). */
  safeAreaEdges?: ReadonlyArray<'top' | 'right' | 'bottom' | 'left'>;
  /**
   * (revision 7) The router's drawn header search is being edited: the top screen hides its navigation bar, animated
   * (UIKit's hidesNavigationBarDuringPresentation timing), and shows it again when editing ends or another screen comes on
   * top. Default false.
   */
  searchActive?: boolean;
  /** (iOS, revision 10) The drawn search row's height, added to the screen's top safe area while it shows. */
  searchRowInset?: number;
  onBarItemPress?: NativeEvent<{routeKey: string; id: string}>;
  /** A menu row (`menuItemId`): of the bar item `barItemId`, or of the title menu when `barItemId` is ''. */
  onMenuSelect?: NativeEvent<{
    routeKey: string;
    barItemId: string;
    menuItemId: string;
  }>;
  onScreenInsetsChange?: NativeEvent<ScreenInsetsEvent>;
  /**
   * (revision 7) The navigation bar's live bottom edge, its maxY in this view's coordinates (0 while the bar is hidden),
   * on change: the content's scroll, UIKit's collapse/snap/expand animations (per frame), layout. One event on first
   * appearance. The router maps it onto an Animated value on the native driver (chrome/barEdge).
   */
  onBarEdge?: NativeEvent<{routeKey: string; barBottom: number}>;
  /** (revision 13) The native search field's events: typing, focus, blur, Cancel, the keyboard's Search key, a scope pick. */
  onSearchChange?: NativeEvent<{routeKey: string; text: string}>;
  onSearchFocus?: NativeEvent<{routeKey: string}>;
  onSearchBlur?: NativeEvent<{routeKey: string}>;
  onSearchCancel?: NativeEvent<{routeKey: string}>;
  onSearchButtonPress?: NativeEvent<{routeKey: string; text: string}>;
  onScopeChange?: NativeEvent<{routeKey: string; index: number}>;
};

/** The native search controller's options (StackScreen revision 13). */
export type NativeSearchBarOptions = {
  enabled?: boolean;
  /** automatic: UIKit's default (iOS 26: stacked under the large title); stacked; integrated (iOS 26: the bar's search). */
  placement?: 'automatic' | 'stacked' | 'integrated';
  /** (revision 15) With `integrated`: iOS 26's search button in the bar that expands into the top field. */
  integratedAsButton?: boolean;
  placeholder?: string;
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  hidesWhenScrolling?: boolean;
  obscuresBackground?: boolean;
  /** Controlled: applied when it changes and differs from the field. */
  text?: string;
  cancelButtonText?: string;
  /** First responder once, on first appearance. */
  autoFocus?: boolean;
  /** A scope bar under the field while editing (empty = none). */
  scopeTitles?: readonly string[];
  /** The selected scope, applied when it changes. */
  selectedScopeIndex?: number;
  /** (StackScreen revision 14) A change re-applies `text`, even when it equals the last value sent. */
  textRevision?: number;
  /** The typed text's colour (absent: UIKit's own, following the field's interface style). */
  textColor?: ColorValue;
  /** The placeholder's and the magnifier glyph's colour. */
  placeholderColor?: ColorValue;
  /** The caret, selection and cancel control's colour. */
  tintColor?: ColorValue;
  /** The field's fill. */
  fieldColor?: ColorValue;
};

/** A header subtree the bar hosts (lane L1b): a child of `AstryxStackScreen`. */
export type StackHeaderSlotNativeProps = ViewProps & {
  slot: 'title' | 'left' | 'right';
};

export type TabsHostNativeProps = ViewProps & {
  navigatorKey: string;
  selectedRouteKey: string;
  /** Bumped by the router to re-assert `selectedRouteKey` when it did not follow a native tab selection. */
  selectionNonce?: number;
  tabBarMinimizeBehavior?:
    'automatic' | 'never' | 'onScrollDown' | 'onScrollUp';
  tabBarControllerMode?: 'automatic' | 'tabBar' | 'tabSidebar';
  tabBarHidden?: boolean;
  tabBarActiveTintColor?: ColorValue;
  tabBarInactiveTintColor?: ColorValue;
  /** Revision 5 (Android): the bar's surface. */
  tabBarBackgroundColor?: ColorValue;
  /** Revision 5 (Android): the selected destination's indicator pill. */
  tabBarActiveIndicatorColor?: ColorValue;
  /** The tab bar controller's interface style ('unspecified' follows the system); the router sets it from the theme. */
  colorScheme?: 'unspecified' | 'light' | 'dark';
  onTabSelect?: NativeEvent<{
    navigatorKey: string;
    routeKey: string;
    reselected: boolean;
  }>;
  onTabLongPress?: NativeEvent<{navigatorKey: string; routeKey: string}>;
};

export type TabScreenNativeProps = ViewProps & {
  routeKey: string;
  /** The tab's own scroll target (§7) when it has no stack: minimize on scroll, re-select to top. */
  scrollViewNativeID?: string;
  title?: string;
  /** Wins over `title` on the tab button. */
  tabBarLabel?: string;
  /** `{sf}`, `{image}`; `{glyph}` best effort (the router resolves Astryx glyph names to `{sf}`). */
  tabBarIcon?: NavigationIcon;
  tabBarBadge?: string;
  /** Revision 7: the badge's fill. */
  tabBarBadgeColor?: ColorValue;
  /** Revision 7: the badge's words. */
  tabBarBadgeTextColor?: ColorValue;
  tabBarAccessibilityLabel?: string;
  tabBarButtonTestID?: string;
  tabBarRole?: 'default' | 'search';
  /** false: never selected natively; a tap is still reported (`onTabSelect`, `reselected: false`): don't follow it. */
  tabBarSelectionEnabled?: boolean;
  /** The host owns a re-select: pop to the root (when `popToRootEnabled`, else `onBackPrevented` `reselect`) or scroll a
   *  root screen to the top; `none` suppresses both (`onTabSelect {reselected: true}` still fires). The router does not
   *  pop for a system tab bar. */
  tabBarRepeatedPressBehavior?: 'popToTopThenScrollToTop' | 'none';
  /** `disabled` keeps the bars horizontal while this stack-less tab is selected (iOS 27.1); a tab holding a stack
   *  answers through the stack's top screen. Default `automatic`. */
  verticalBarBehavior?: 'automatic' | 'disabled';
  /** A stack-less tab's size and safe area (tab bar and accessory included): `useScreenInsets()` there. */
  onScreenInsetsChange?: NativeEvent<ScreenInsetsEvent>;
};

export type TabAccessoryNativeProps = ViewProps & {
  /** Revision 4 (iOS 26): hide the accessory's system platter and press bloom, keeping its content mounted and touchable. */
  isChromeHidden?: boolean;
  onTabAccessoryPlacementChange?: NativeEvent<{
    placement: 'expanded' | 'inline';
  }>;
};

export type StackHostViews = {
  Host:
    | HostComponent<StackHostNativeProps>
    | React.ComponentType<StackHostNativeProps>;
  Screen:
    | HostComponent<StackScreenNativeProps>
    | React.ComponentType<StackScreenNativeProps>;
  /** Null when this binary lacks the header slot view (header subtrees then do not show). */
  HeaderSlot:
    | HostComponent<StackHeaderSlotNativeProps>
    | React.ComponentType<StackHeaderSlotNativeProps>
    | null;
};

export type TabsHostViews = {
  Host:
    | HostComponent<TabsHostNativeProps>
    | React.ComponentType<TabsHostNativeProps>;
  Screen:
    | HostComponent<TabScreenNativeProps>
    | React.ComponentType<TabScreenNativeProps>;
  Accessory:
    | HostComponent<TabAccessoryNativeProps>
    | React.ComponentType<TabAccessoryNativeProps>;
};

/**
 * The navigation hosts' entry (`/host`: `isStackHostAvailable`, `isTabsHostAvailable`, `stackHostViews`, `tabsHostViews`),
 * what a router author programs against; `/testing` ships `mockNavigationCapability()` for it.
 */
export interface NavigationHostsApi {
  /** Whether this binary has the native stack host (the `navigation` capability is linked). */
  isStackHostAvailable(): boolean;
  isTabsHostAvailable(): boolean;
  /** The stack host's views, or null when the binary lacks them. */
  stackHostViews(): StackHostViews | null;
  /** The tabs host's views, or null when the binary lacks them. */
  tabsHostViews(): TabsHostViews | null;
}
