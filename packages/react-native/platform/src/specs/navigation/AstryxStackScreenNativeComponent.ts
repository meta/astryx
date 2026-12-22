// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for one screen of the iOS stack host (ios/navigation/AstryxStackScreenView.mm), the navigation design §3.2,
 * §3.3 and the host contract §3.6. The screen is the content of its own view controller in the host's
 * UINavigationController. Its shadow node (hand-written, so `interfaceOnly`) is root-kind with its size — and, on
 * `safeAreaEdges`, its padding — as state: the controller view's bounds and safe area, reported synchronously at every
 * layout, so a push's first frame is laid out at the real size (the presentation host's pattern).
 * - `routeKey`: the route's key. `active`: the route is in the router's state; false = being removed (card routes only;
 *   modal routes go through the presentation host): the screen stays mounted until the host reports
 *   `onScreenDismissed`, so its content stays drawn while UIKit animates the pop.
 * - The other props have the meaning of the stack option of the same name (§5.3). Booleans are positive.
 *   `headerBackTitle` is the back button's title shown ON this screen: absent = UIKit's default, '' = the chevron only
 *   (codegen strings cannot be null, so the JavaScript face sets `hasHeaderBackTitle` when it is given); the host applies
 *   it and `headerBackButtonDisplayMode` to the item below, where UIKit reads them. `gestureEnabled` governs the edge
 *   pop and the iOS 26 content pop; `fullScreenGestureEnabled` (default false, React Navigation's) only the ported
 *   full-width pan below iOS 26 (lane L1b). `animationTypeForReplace`: a replaced top animates as a push or a pop. `safeAreaEdges` pads non-scrolling content
 *   by the controller's safe area in the same commit as its size (scroll views use automatic inset adjustment; partial
 *   regions use SafeAreaView's edges); default none, so a drawn header never double-pads.
 * - Bar and toolbar items are data with a stable `id` (`kind`: `button`, `menu`, `spacer`, `flexibleSpacer`; `icon`: an
 *   SF Symbol name, an Astryx glyph name or an image URI; `badge` '' = none; `menu`/`headerTitleMenu`: an `AstryxMenuSpec`
 *   as JSON — `{version: 1, items}`, the system menu's tree — '' = none). `scrollEdgeEffects` sides: `automatic`, `soft`,
 *   `hard`, `hidden`. `headerTitleStyle`/`headerLargeTitleStyle` `fontWeight`: CSS weights ('' = the system's).
 * - No search option: the header's search field is the router's, drawn with the library's SearchField under the bar
 *   (src/navigation/stack/HeaderSearchField); the screen builds no search controller.
 * - `estimatedWidth`/`estimatedHeight`: the first layout's size; the navigator passes the screen's own estimate, else
 *   the host's, else the window's; the host then seeds a new screen with its bounds until the controller lays out.
 * - `scrollViewNativeID`: the screen's main scroll view (the scroll target, §7): the view carrying that `nativeID` (a
 *   ScrollView or FlatList) is the controller's content scroll view (large-title collapse, scroll edge effects); '' =
 *   the first vertical scroll view in the screen.
 * - Header subtrees (`headerTitle`/`headerLeft`/`headerRight` as React): children wrapped in `AstryxHeaderSlot`
 *   (`slot`: `title`, `left`, `right`), hosted in the bar (revision 2); every other child is the screen's content.
 * - Bar items are in visual order (leading → trailing) on both sides. `sharesBackground` defaults to UIKit's YES only when
 *   sent: the router always sends it.
 *
 * - `appearance` (`unspecified` default | `light` | `dark`, iOS and Android; an addition carried by the named contract
 *   feature `screen-appearance`, not a revision): the screen's own light/dark, whatever the host's `colorScheme` and the
 *   app's mode. While the screen is the top screen its chrome is in it — the navigation bar (large title, title, bar
 *   buttons and their glass, search field), the status-bar glyphs (and on Android the navigation-bar glyphs), the
 *   window/screen background behind it, and surfaces it presents natively (iOS sheets, menus and alerts presented by its
 *   controller; Android Dialog windows' bars and background) — and the chrome changes inside the push and pop
 *   transitions' own frames: iOS through UIKit (the screen controller's `overrideUserInterfaceStyle`; the navigation
 *   bar's style follows the top screen inside the transition coordinator's alongside animation; every screen's item
 *   appearance resolves its title colours in its own style; the status bar is asked through the screen); Android on the
 *   incoming fragment's first pre-draw (push) and at a predictive back's commit, never at transition start. An
 *   interactive back keeps the top screen's appearance until it commits; a cancelled one changes nothing.
 *   `unspecified` keeps today's behaviour: the screen follows the host. A binary without it ignores the prop.
 * Cross-host: `hidesTabBarWhenPushed` sets the screen controller's `hidesBottomBarWhenPushed`; a tabs host above the
 * stack (AstryxTabsHost) follows it through UIKit when the screen is pushed — no tabs-host prop or revision.
 * Events: `onBarItemPress {routeKey, id}`; `onMenuSelect {routeKey, barItemId, menuItemId}` (a row of a bar item's menu,
 * or of the title menu when `barItemId` is ''; additive); `onScreenInsetsChange {routeKey, width, height, insets,
 * topBarBottom, verticalBarEdge}` — what `useScreenInsets()` returns (the shadow node's state carries the same numbers
 * for native layout; the event may trail it by one frame); revision 4 adds `topBarBottom`, the navigation bar's bottom
 * edge in window coordinates (0 with the bar hidden), so overlays find the bar's coverage when the screen's content
 * starts below an opaque bar (its top inset is then 0); revision 9 adds `verticalBarEdge` (`none` | `leading` |
 * `trailing`), the edge where the system places this screen's vertical bar, `none` where it places none — below iOS
 * 27.1, in a window pose without one, and for a `verticalBarBehavior: 'disabled'` screen, whose bars are horizontal
 * (measured on the iPhone Duo simulator: the trait follows the placement, not a hypothetical edge; a bar hidden for
 * the moment keeps its edge, per the SDK) — read from the screen's traits in the same layout pass (iOS 27.1: iPhone
 * Duo and other windows that resize while the app runs). The insets are the truth of the room a bar takes.
 * - Vertical bars (iOS 27.1): UIKit moves nav items, toolbar items and the tab bar into one vertical bar by itself. An
 *   item's `axis` (`automatic` default, `horizontalOnly`, `verticalPreferred`) says whether it may join it and
 *   `visibilityPriority` (`standard` default, `low`, `high`; iOS 27) what overflows into the menu first; UIKit never
 *   shows a custom view (a header slot) or a title-only item vertically. `verticalBarBehavior` (`automatic` | `disabled`)
 *   keeps this screen's bars horizontal; `verticalBarCompression` (`automatic` | `prefersBarItems` | `prefersTabBar`)
 *   says what compresses first when the tab bar shares the vertical bar. Below the floors they are ignored. Android
 *   has no vertical bars: the two props are documented no-ops there (ScreenOptions.UNAVAILABLE), the item fields are
 *   not read, and the screen sends no `verticalBarEdge` (read as `none`) — it claims revision 9 only once it does.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability:
 * lab.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type StackBarItem = Readonly<{
  id: string;
  kind?: string;
  title?: string;
  /** (iOS, revision 11) kind `status`: the second, smaller line under `title`. */
  subtitle?: string;
  /** `scene` (revision 8): the glyph's drawing as a `VectorScene` (wire version 1) JSON, drawn by the bar when no image is given. */
  icon?: Readonly<{
    sf?: string;
    glyph?: string;
    image?: string;
    scene?: string;
  }>;
  accessibilityLabel?: string;
  /** The item's VoiceOver hint (what a press does). */
  accessibilityHint?: string;
  prominent?: boolean;
  badge?: string;
  /** a dot badge (wins over `badge`); the badge's spoken text; the item's selected state. */
  badgeIndicator?: boolean;
  badgeLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  sharesBackground?: boolean;
  hidesSharedBackground?: boolean;
  menu?: string;
  /** `automatic`, `horizontalOnly`, `verticalPreferred`: whether the item joins the vertical bar (iOS 27.1). */
  axis?: string;
  /** `standard`, `low`, `high`: what overflows into the menu first (iOS 27). */
  visibilityPriority?: string;
}>;

export type StackTitleStyle = Readonly<{
  fontFamily?: string;
  fontSize?: CodegenTypes.Float;
  fontWeight?: string;
  color?: ColorValue;
}>;

export type StackScreenRouteEvent = Readonly<{routeKey: string}>;
export type StackSearchChangeEvent = Readonly<{routeKey: string; text: string}>;
export type StackScopeChangeEvent = Readonly<{
  routeKey: string;
  index: CodegenTypes.Int32;
}>;
export type StackBarItemEvent = Readonly<{routeKey: string; id: string}>;
/** a menu row chosen — `barItemId` is the bar item's id ('' = the title menu), `menuItemId` the row's. */
export type StackMenuSelectEvent = Readonly<{
  routeKey: string;
  barItemId: string;
  menuItemId: string;
}>;
export type StackScreenInsetsEvent = Readonly<{
  routeKey: string;
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
  insets: Readonly<{
    top: CodegenTypes.Double;
    right: CodegenTypes.Double;
    bottom: CodegenTypes.Double;
    left: CodegenTypes.Double;
  }>;
  /**
   * Revision 4: the navigation bar's bottom edge in WINDOW coordinates (0 with the bar hidden or off screen). Compared in
   * window coordinates only; a consumer whose root sits inside a surface (a namespaced runtime) subtracts that root's
   * window offset (measured with measureInWindow). On Android, the expanded bar's bottom while a large title collapses
   * (reported at layout, not per scrolled frame).
   */
  topBarBottom?: CodegenTypes.Double;
  /** Revision 9: `none`, `leading`, `trailing`: where the system places this screen's vertical bar; `none` without one (iOS 27.1). */
  verticalBarEdge: string;
}>;

/** `onBarEdge`: the navigation bar's bottom edge (maxY) in this screen view's coordinates; 0 with the bar hidden. */
export type StackBarEdgeEvent = Readonly<{
  routeKey: string;
  barBottom: CodegenTypes.Double;
}>;

export interface NativeProps extends ViewProps {
  routeKey?: string;
  active?: CodegenTypes.WithDefault<boolean, true>;
  title?: string;
  headerShown?: CodegenTypes.WithDefault<boolean, true>;
  headerTransparent?: CodegenTypes.WithDefault<boolean, false>;
  headerLargeTitleEnabled?: CodegenTypes.WithDefault<boolean, false>;
  /** (revision 17) The large title in the bar row instead of under it (the composed header's `heading`). */
  headerLargeTitleInRow?: CodegenTypes.WithDefault<boolean, false>;
  headerSubtitle?: string;
  headerLargeSubtitle?: string;
  headerBackTitle?: string;
  hasHeaderBackTitle?: CodegenTypes.WithDefault<boolean, false>;
  headerBackVisible?: CodegenTypes.WithDefault<boolean, true>;
  headerBackButtonDisplayMode?: CodegenTypes.WithDefault<
    'default' | 'generic' | 'minimal',
    'default'
  >;
  headerBackButtonMenuEnabled?: CodegenTypes.WithDefault<boolean, true>;
  headerTintColor?: ColorValue;
  headerTitleStyle?: StackTitleStyle;
  headerLargeTitleStyle?: StackTitleStyle;
  headerShadowVisible?: CodegenTypes.WithDefault<boolean, true>;
  /**
   * `backgroundColor` → an opaque bar in that colour (replaces Liquid Glass on iOS 26; `headerTransparent` wins).
   * (Android, revision 18) `scrolledBackgroundColor` → the bar's colour once content scrolls under it;
   * `scrolledBorderColor` → a hairline at its bottom edge then.
   */
  headerStyle?: Readonly<{
    backgroundColor?: ColorValue;
    scrolledBackgroundColor?: ColorValue;
    scrolledBorderColor?: ColorValue;
  }>;
  headerLeftItems?: ReadonlyArray<StackBarItem>;
  headerRightItems?: ReadonlyArray<StackBarItem>;
  headerTitleMenu?: string;
  toolbarItems?: ReadonlyArray<StackBarItem>;
  toolbarShown?: CodegenTypes.WithDefault<boolean, false>;
  /** (iOS, revision 11) The toolbar hides on a downward drag of the content and returns on an upward one (Safari). */
  toolbarHidesOnScroll?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * (iOS, revision 11) Read when the screen is pushed: a tabs host's tab bar slides away with the push, back on pop. A
   * change after the push takes effect on its next push; a stack's root screen is never pushed (no effect there).
   */
  hidesTabBarWhenPushed?: CodegenTypes.WithDefault<boolean, false>;
  scrollEdgeEffects?: Readonly<{top?: string; bottom?: string}>;
  gestureEnabled?: CodegenTypes.WithDefault<boolean, true>;
  fullScreenGestureEnabled?: CodegenTypes.WithDefault<boolean, false>;
  animation?: CodegenTypes.WithDefault<'default' | 'fade' | 'none', 'default'>;
  animationTypeForReplace?: CodegenTypes.WithDefault<'push' | 'pop', 'push'>;
  /** (Android, revision 12) The back gesture's preview: `shrink` shrinks this screen over the one under it. */
  backPreview?: CodegenTypes.WithDefault<'default' | 'shrink', 'default'>;
  /** The screen's own light/dark while it is on top: its chrome follows it (see `appearance` above). */
  appearance?: CodegenTypes.WithDefault<
    'unspecified' | 'light' | 'dark',
    'unspecified'
  >;
  statusBarStyle?: CodegenTypes.WithDefault<'auto' | 'light' | 'dark', 'auto'>;
  statusBarHidden?: CodegenTypes.WithDefault<boolean, false>;
  statusBarAnimation?: CodegenTypes.WithDefault<
    'fade' | 'slide' | 'none',
    'fade'
  >;
  autoHideHomeIndicator?: CodegenTypes.WithDefault<boolean, false>;
  verticalBarBehavior?: CodegenTypes.WithDefault<
    'automatic' | 'disabled',
    'automatic'
  >;
  verticalBarCompression?: CodegenTypes.WithDefault<
    'automatic' | 'prefersBarItems' | 'prefersTabBar',
    'automatic'
  >;
  /** `top`, `right`, `bottom`, `left` (strings: codegen needs a default for an enum array, and this one defaults to none). */
  safeAreaEdges?: ReadonlyArray<string>;
  estimatedWidth?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  estimatedHeight?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  scrollViewNativeID?: string;
  /** (iOS) The router's drawn search field is being edited: the top screen's navigation bar hides (revision 7). */
  searchActive?: CodegenTypes.WithDefault<boolean, false>;
  /** (iOS) The drawn search row's height (pt): additional top safe area on the screen while > 0 (revision 10). */
  searchRowInset?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  /**
   * (iOS, revision 13) The screen's native search field (one UISearchController on its navigation item while `enabled`;
   * disabled or absent tears it down): `placement` (automatic: UIKit's choice — on an iOS 26 iPhone it may move the field
   * into the bottom toolbar; stacked: always under the title in the navigation bar, collapsing with the large title
   * (toolbar integration off); integrated: iOS 26 the bar's own search, 16–25 inline), `placeholder`,
   * `autoCapitalize`, `hidesWhenScrolling` (visible at rest when the screen appears, then tucks under the bar as the
   * content scrolls and comes back at the top — Settings, Files; false keeps it pinned below the bar),
   * `obscuresBackground` (dims the content while the field is empty; revision 16: once there is text the screen shows
   * through and stays tappable, as Calendar), `text` (controlled: applied when it changes and differs from
   * the field), `cancelButtonText` (best effort, iOS 16–25; iOS 26 closes with a glyph), `autoFocus` (first responder once, after the first appearance's transition),
   * `scopeTitles` (a scope bar under the field while editing; empty = none) and `selectedScopeIndex` (applied when it
   * changes; the person's tap reports through onScopeChange).
   */
  headerSearchBarOptions?: Readonly<{
    enabled?: boolean;
    placement?: CodegenTypes.WithDefault<
      'automatic' | 'stacked' | 'integrated',
      'automatic'
    >;
    /** (revision 15) With `integrated`: iOS 26's search button in the bar that expands into the field at the top. */
    integratedAsButton?: boolean;
    placeholder?: string;
    autoCapitalize?: CodegenTypes.WithDefault<
      'none' | 'words' | 'sentences' | 'characters',
      'sentences'
    >;
    hidesWhenScrolling?: boolean;
    obscuresBackground?: boolean;
    text?: string;
    cancelButtonText?: string;
    autoFocus?: boolean;
    scopeTitles?: ReadonlyArray<string>;
    selectedScopeIndex?: CodegenTypes.Int32;
    /** (revision 14) Bump to re-apply `text` even when unchanged. */
    textRevision?: CodegenTypes.Int32;
    /**
     * The field's colours (absent = UIKit's own, which follow the field's interface style): `textColor` (the typed
     * text), `placeholderColor` (the placeholder and the magnifier glyph), `tintColor` (caret, selection and the
     * cancel control) and `fieldColor` (the field's fill). The router sends the theme's text, secondary text, accent
     * and muted background, read in the screen's theme, so the field reads on the theme's page in every appearance;
     * a theme that asks for the system's own field fill sends none. A binary without them ignores them.
     */
    textColor?: ColorValue;
    placeholderColor?: ColorValue;
    tintColor?: ColorValue;
    fieldColor?: ColorValue;
  }>;
  onBarItemPress?: CodegenTypes.DirectEventHandler<StackBarItemEvent>;
  onMenuSelect?: CodegenTypes.DirectEventHandler<StackMenuSelectEvent>;
  onScreenInsetsChange?: CodegenTypes.DirectEventHandler<StackScreenInsetsEvent>;
  /** The bar's live bottom edge (revision 7); bound on the UI thread by the router (native driver). */
  onBarEdge?: CodegenTypes.DirectEventHandler<StackBarEdgeEvent>;
  onSearchChange?: CodegenTypes.DirectEventHandler<StackSearchChangeEvent>;
  onSearchFocus?: CodegenTypes.DirectEventHandler<StackScreenRouteEvent>;
  onSearchBlur?: CodegenTypes.DirectEventHandler<StackScreenRouteEvent>;
  onSearchCancel?: CodegenTypes.DirectEventHandler<StackScreenRouteEvent>;
  onSearchButtonPress?: CodegenTypes.DirectEventHandler<StackSearchChangeEvent>;
  /** (revision 13) The person picked a scope (the scope bar's segment index). */
  onScopeChange?: CodegenTypes.DirectEventHandler<StackScopeChangeEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>('AstryxStackScreen', {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
