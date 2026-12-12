// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Stack screen options: the familiar names, so today's options keep compiling. `render="system"` maps them onto
 * the native stack screen (host props carry the same names); `render="drawn"` draws no native bar (`header`
 * renders the screen's drawn header). Documented gaps (not planned): gestureDirection, gestureResponseDistance,
 * animationDuration, animationMatchesGesture, custom transitions, orientation, keyboardHandlingEnabled,
 * navigationBarHidden (Android).
 */
import type React from 'react';
import type {ColorValue, StyleProp, ViewStyle} from 'react-native';
import type {Route} from '../router/types';

/** An icon as option data: an SF Symbol, an Astryx glyph, or an image URI (`scene`: the glyph's drawing the router adds for a built-in glyph; apps leave it out). */
export type NavigationIcon = {
  sf?: string;
  glyph?: string;
  image?: string;
  scene?: string;
};

/**
 * A native menu (AstryxMenuSpec v1, the system menu's builder): rows with an id, a title, an icon, and nested rows. A row
 * with `items` is a submenu; with `inline` too, a section shown in place between dividers. `onSelect` gets the chosen
 * row's id.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type NavigationMenu = {
  title?: string;
  items: ReadonlyArray<{
    id: string;
    title: string;
    subtitle?: string;
    icon?: NavigationIcon;
    destructive?: boolean;
    disabled?: boolean;
    checked?: boolean;
    inline?: boolean;
    items?: NavigationMenu['items'];
  }>;
  onSelect?: (id: string) => void;
};

/**
 * How a bar item is named: a `label`, or an `icon` with an `accessibilityLabel` (VoiceOver and the Large Content
 * Viewer read it; an icon-only item without one is a type error).
 */
export type BarItemNaming =
  | {label: string; icon?: NavigationIcon; accessibilityLabel?: string}
  | {label?: undefined; icon: NavigationIcon; accessibilityLabel: string};

/** What button and menu items share. */
type BarItemCommon = {
  /** VoiceOver's hint: what a press does (app rule: every control has one). */
  accessibilityHint?: string;
  /** Default: the item's position. Presses and menu rows route by it, so a reordered list keeps menus and badges with the right item. */
  id?: string;
  badge?: string | number;
  /** A dot badge (iOS 26); wins over `badge`. */
  badgeIndicator?: boolean;
  /** The badge's spoken text (VoiceOver reads it as the item's value). */
  badgeLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  /** iOS 26 glass grouping: default true (shares its neighbours' background). */
  sharesBackground?: boolean;
  hidesSharedBackground?: boolean;
  /**
   * iOS 27.1 presents nav items, toolbar items and the tab bar vertically in some window poses (iPhone Duo and other
   * windows that resize while the app runs). `automatic` (default): UIKit decides from the item's content — an item
   * with a title and no icon, or a custom view, never joins the vertical bar, so give every item an icon;
   * `horizontalOnly`: shown only while a horizontal bar exists; `verticalPreferred`: prefers the vertical bar. System
   * render only (the drawn bars ignore it).
   */
  axis?: 'automatic' | 'horizontalOnly' | 'verticalPreferred';
  /** What overflows into the bar's menu first when space is short (iOS 27): `low` first, `high` last. System render only. */
  visibilityPriority?: 'low' | 'standard' | 'high';
};

/**
 * A bar item as data, shared by the native bar (system) and the library's `BarButton`/`BarButtonGroup`
 * (drawn). `headerLeftItems`/`headerRightItems`/`toolbarItems` list items in visual order, leading → trailing (unlike
 * react-native-screens' `unstable_headerRightItems`, whose first item is the trailing-most).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type BarItem =
  | (BarItemNaming &
      BarItemCommon & {
        type?: 'button';
        variant?: 'plain' | 'prominent';
        onPress?: () => void;
      })
  | (BarItemNaming & BarItemCommon & {type: 'menu'; menu: NavigationMenu})
  | {type: 'spacing'; id?: string; flexible?: boolean}
  /**
   * Non-interactive text, such as Mail's "Updated Just Now" between its toolbar buttons: one or two centred lines in
   * the bar, read as static text. System render (iOS); the drawn header leaves it out.
   */
  | {type: 'status'; id?: string; label: string; subtitle?: string};

/**
 * The bar's background (`headerStyle`): an opaque bar in `backgroundColor` (replaces Liquid Glass on iOS 26;
 * `headerTransparent` wins). `scrolledBackgroundColor` (Android, StackScreen revision 18): the bar's colour once content
 * scrolls under it (the small bar lifted, the medium bar collapsed); without it the bar keeps `backgroundColor`.
 * `scrolledBorderColor` (Android, revision 18): a hairline at the bar's bottom edge once content scrolls under it.
 */
export type HeaderStyle = {
  backgroundColor?: ColorValue;
  scrolledBackgroundColor?: ColorValue;
  scrolledBorderColor?: ColorValue;
};

/**
 * The screen's header search (`headerSearchBarOptions`). Under `render="system"` the router draws it with the library's
 * SearchField under the native bar (stack/HeaderSearchField: Astryx's design, the native bar's layout); the native
 * screen receives no search option. The names stay UIKit's.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type SearchBarOptions = {
  /**
   * Where the field sits. With the native search field (iOS, render="system", StackScreen revision 13): `automatic` is
   * UIKit's default (iOS 26: under the large title, as Settings and Mail), `stacked` under the title, `integrated` the
   * bar's own search on iOS 26, `integratedButton` (StackScreen revision 15) iOS 26's search button in the bar that expands
   * into the field at the top when tapped (Calendar; `integrated` on older binaries and below iOS 26). The router's drawn
   * row (older binaries, Android, render="drawn") draws every placement as the row under the title; `integrated` is told
   * once in development.
   */
  placement?: 'automatic' | 'integrated' | 'stacked' | 'integratedButton';
  /** The field's words while empty, and its spoken name. Default: the translated "Search". */
  placeholder?: string;
  /** The keyboard's capitalization. Default `sentences` (react-native-screens' default; UISearchBar's). */
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  /**
   * Default false: the field stays pinned below the bar (under the large title) as the screen scrolls. True opts in to
   * the shrink on scroll: the field rises with the content and fades under the bar, and comes back at the top (UIKit's
   * `hidesSearchBarWhenScrolling`, as Shortcuts; on iOS 26 use `placement: 'stacked'` so UIKit keeps the field under the
   * title). True needs the screen's main scroll view on its scroll target (`ScreenScroll` / `useScreenScrollProps`);
   * without one the field stays below the bar. iOS and Android alike.
   */
  hideWhenScrolling?: boolean;
  /**
   * Default true: dims the content while the field is being edited and still empty (a tap on the dim cancels the search);
   * once there is text the screen — filtered in place from `onChangeText` — shows through and stays tappable (Calendar;
   * the native field from StackScreen revision 16, the drawn row always). False: no dim at all.
   */
  obscureBackground?: boolean;
  /** Focuses the field (the keyboard comes up) when the screen mounts, not on later returns to it. Default false. */
  autoFocus?: boolean;
  /**
   * Applied to the field whenever this value changes: set it to clear ('') or fill the field from JavaScript. Typing is
   * the field's own and reports through `onChangeText` (sending the same value again changes nothing).
   */
  text?: string;
  /** Cancel's label (iOS; the Android Back's spoken name). Default: the translated "Cancel". */
  cancelButtonText?: string;
  onChangeText?: (text: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  /** Cancel (iOS) or Back (Android) cleared the field and dismissed the keyboard. */
  onCancelButtonPress?: () => void;
  /** The keyboard's Search key, with the current text. */
  onSearchButtonPress?: (text: string) => void;
  /**
   * A scope bar under the field while it's edited (Mail's "All Mailboxes · Current Mailbox"), with the selected scope.
   * The native search field only (StackScreen revision 13); the drawn row shows no scope bar.
   */
  scopeTitles?: readonly string[];
  /** The selected scope's index; applied when it changes. */
  selectedScopeIndex?: number;
  /** The person picked a scope. */
  onScopeChange?: (index: number) => void;
  /**
   * Bump it to apply `text` again even when the value is unchanged (a repeated link with the same query after the person
   * typed). Both fields honour it: the native one (StackScreen revision 14; older binaries ignore it) and the drawn row.
   */
  textRevision?: number;
};

/**
 * The bar's title font. The large title's `fontSize` scales with Dynamic Type; the inline title keeps its size, as the
 * system's does in a bar of fixed height (the Large Content Viewer shows it larger).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type TitleStyle = {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: ColorValue;
};
/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type ScrollEdgeEffect = 'automatic' | 'soft' | 'hard' | 'hidden';

/**
 * What a drawn `header` gets. `navigation` goes back only; a drawn header calls `useNavigation()` for anything more.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type HeaderProps = {
  route: Route;
  options: StackOptions;
  back: {title: string | undefined} | undefined;
  navigation: {goBack(): void};
};

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type StackOptions = {
  title?: string;
  headerShown?: boolean;
  headerTransparent?: boolean;
  headerLargeSubtitle?: string;
  headerTitleStyle?: TitleStyle;
  headerLargeTitleStyle?: TitleStyle;
  headerTintColor?: ColorValue;
  headerShadowVisible?: boolean;
  /** An opaque bar in `backgroundColor` (replaces Liquid Glass on iOS 26); unset: the system's bar. `headerTransparent` wins. */
  headerStyle?: HeaderStyle;
  headerBackTitle?: string;
  headerBackButtonDisplayMode?: 'default' | 'generic' | 'minimal';
  headerBackVisible?: boolean;
  headerBackButtonMenuEnabled?: boolean;
  toolbarItems?: readonly BarItem[];
  /** Default false (no toolbar). */
  toolbarShown?: boolean;
  /**
   * Default false. true: the toolbar hides while the person scrolls the content down and comes back when they scroll up,
   * reach the top or the end (Safari's); it doesn't animate under Reduce Motion. System render (iOS).
   */
  toolbarHidesOnScroll?: boolean;
  /**
   * Default false. true: pushed inside tabs, this screen hides the tab bar while it's on top; it slides away with the push
   * and comes back on the pop (Mail's message, Photos' viewer). Read when the screen is pushed: a later change takes
   * effect on its next push; a stack's first screen keeps the tab bar. System render (iOS).
   */
  hidesTabBarWhenPushed?: boolean;
  scrollEdgeEffects?: {top?: ScrollEdgeEffect; bottom?: ScrollEdgeEffect};
  /** false: no back swipe while this screen is on top (the host's `swipeEnabled`). */
  gestureEnabled?: boolean;
  fullScreenGestureEnabled?: boolean;
  animation?: 'default' | 'fade' | 'none' | 'slide_from_bottom';
  animationTypeForReplace?: 'push' | 'pop';
  /**
   * Android: the back gesture's preview. `shrink` shrinks this screen toward the trailing side with rounded corners over
   * the screen it returns to (the native stack host's revision 12); default Material's shared axis. iOS ignores it.
   */
  backPreview?: 'default' | 'shrink';
  /**
   * The style of the view the screen's content renders in (its page fill). A modal route (`modal`, `formSheet`, …) takes
   * only its own (options, group, setOptions — `sheetOptions` sets the surface fill), on a full-size view that fills the
   * sheet at every detent; a modal route without one shows the platform's sheet material (iOS 26's glass at a partial
   * detent).
   */
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * This screen's own light/dark, whatever the app's mode and the rest of the stack: its content draws in it (the router
   * scopes it with a nested AstryxProvider) and, while it is the top screen, so does the native chrome — the navigation
   * bar (title, large title, bar buttons, search field), the status bar (and Android's navigation-bar glyphs), the tab
   * bar of the tabs it sits in, the background behind it and surfaces it presents. The chrome changes inside the push
   * and pop transitions (an interactive back that is cancelled changes nothing). Theme-derived options the screen
   * inherits from the navigator (`stackOptions(theme)`: tint, title colours, page fill, Android bar colours, status bar)
   * are re-read in this appearance; the screen's own options win as given. The tab bar's colours are the tabs'
   * (their theme defaults and their options given as a function of the theme, `({theme}) => …` or `themed(…)`): they are
   * resolved in this appearance too while the screen is on top of the focused tab, for the system and the drawn bar;
   * plain tab colours are kept as given. Unset: the screen follows the app.
   * An older binary keeps the chrome app-wide. For a cold link to a screen (no screen under it
   * to keep), `AstryxAppearance.setOverride(mode, {persist: false})` remains the app-wide route.
   */
  appearance?: 'light' | 'dark';
  statusBarStyle?: 'auto' | 'light' | 'dark';
  statusBarHidden?: boolean;
  statusBarAnimation?: 'none' | 'fade' | 'slide';
  autoHideHomeIndicator?: boolean;
  /**
   * `disabled` keeps this screen's bars horizontal where iOS 27.1 would present them vertically (iPhone Duo and other
   * windows that resize while the app runs); a stable per-screen choice (a fullscreen player, a calculator), never
   * toggled with the screen's state. Default `automatic`. System render: the native bars follow it. Drawn render: the
   * drawn chrome ignores it until a drawn vertical rail exists; the hidden native stack still honours it, so the status
   * bar's axis follows the choice.
   */
  verticalBarBehavior?: 'automatic' | 'disabled';
  /** When the tab bar shares the vertical bar and space is short: what compresses first (iOS 27.1). System render only. */
  verticalBarCompression?: 'automatic' | 'prefersBarItems' | 'prefersTabBar';
  /** Edges whose safe area pads the screen natively (non-scrolling content). */
  safeAreaEdges?: ReadonlyArray<'top' | 'right' | 'bottom' | 'left'>;
  /** Drawn mode: the screen's header (placed over the content; its height reaches `useScreenInsets`). */
  header?: (props: HeaderProps) => React.ReactNode;
  /** Custom views in the native bar (escape hatches; prefer item data), hosted in the bar's header slots. */
  headerLeft?: () => React.ReactNode;
  headerRight?: () => React.ReactNode;
  headerTitle?: string | (() => React.ReactNode);
  presentation?:
    'card' | 'modal' | 'fullScreenModal' | 'formSheet' | 'transparentModal';
  /** Sheet presentations: the stops, each the visible sheet height as a fraction of the window height. */
  sheetAllowedDetents?: readonly number[];
  sheetInitialDetentIndex?: number;
  sheetGrabberVisible?: boolean;
  sheetCornerRadius?: number;
};

/**
 * @internal The composed header's own options (StackHeader sets them; not part of the public options): the large title in
 * the bar row (StackScreen revision 17: iOS 17+, Android), and the bar a screen's `<AppHeader>` declares as the platform's
 * bar takes it (its large title, subtitle, search field, title menu and items).
 */
export type StackHeaderInternalOptions = {
  headerLargeTitleInRow?: boolean;
  headerLargeTitleEnabled?: boolean;
  headerSubtitle?: string;
  /** The header's search field, drawn by the router with the library's SearchField (see SearchBarOptions). */
  headerSearchBarOptions?: SearchBarOptions;
  headerTitleMenu?: NavigationMenu;
  headerLeftItems?: readonly BarItem[];
  headerRightItems?: readonly BarItem[];
};

/** @internal A screen's options as the router reads them: the public ones and the composed header's own. */
export type RouterStackOptions = StackOptions & StackHeaderInternalOptions;
