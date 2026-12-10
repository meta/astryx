// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/TopNav/TopNav.doc.mjs by A §1.2
// Core has no screen header. The header an app draws with any
// router (or none), on the chrome glass: `variant` large (iOS's large title collapsing into the bar's title; Material
// 3's large top app bar), inline (the bar alone) or floating (the header with nothing behind it: the app's mark in
// `startContent`, the top row's buttons in `endContent`, a row of `controls`), the app's IconButton, Button,
// ButtonGroup and DropdownMenu in `startContent` / `endContent` drawn in the bar's glass look, a search
// field that collapses into a circle, a title menu, and the scroll edge under it (`scrollEdge`: the platform's scroll
// edge effect where the engine has it). Driven by the screen's scroll (`useChromeScroll`). Core TopNav's vocabulary
// names the parts (a title, actions).
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {Animated} from 'react-native';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {BarButtonItem} from '../BarButton/BarButton.contract';
import type {DropdownMenuOption} from '../DropdownMenu/DropdownMenu.contract';
import type {ChromeScroll} from '../platform/chromeScroll';
import type {IconName} from '../icons/registry';

/** One choice of the title's menu (`titleMenu.options`). */
export interface HeaderTitleMenuOption {
  /** The choice's value (`titleMenu.value` names the chosen one). */
  value: string;
  label: string;
  icon?: IconName;
  isDisabled?: boolean;
}

/** A menu on the title (places or modes): the title opens it; the chosen option is checked. */
export interface HeaderTitleMenu {
  options: readonly HeaderTitleMenuOption[];
  /** The chosen option's value. */
  value?: string;
  onChange?: (value: string) => void;
  /** The menu's visible title. */
  title?: string;
}

/**
 * The header's search: a starter (`onPress`) or a field (`value` / `onChange`); it collapses into a circle in the bar.
 * @deprecated Pass the field as an element: `search={<TextInput type="search" label="Search" value={q} onChange={setQ} />}`.
 * Removed in 0.2.0.
 */
export interface HeaderSearch {
  /** The placeholder, and its name for screen readers unless `accessibilityLabel` is given ("Search files"). */
  placeholder: string;
  /** The spoken name when it differs from the placeholder ("Search" shown, "Search files" said). */
  accessibilityLabel?: string;
  onPress?: () => void;
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  /**
   * A field's focus and blur, and its Cancel control (shown while it has focus when given; SearchBar's `onCancel`).
   * Ending a field's search (Cancel, the dim, the escape gesture) clears the query through `onChange('')` first.
   */
  onFocus?: () => void;
  onBlur?: () => void;
  onCancel?: () => void;
  /** A field: the keyboard's capitalization (SearchBar's; default `none`). */
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  /** A field: Cancel's words (SearchBar's `cancelLabel`; default the translated "Cancel"). */
  cancelLabel?: string;
  /** A field: focuses it when the header mounts, not under a screen reader (SearchBar's `hasAutoFocus`). Default false. */
  hasAutoFocus?: boolean;
  /**
   * Default true: as the screen scrolls the row rises with the large title, then collapses into the bar's search circle.
   * false: it rises with the large title, then stays below the bar as a field (no circle).
   */
  hidesWhenScrolling?: boolean;
  /**
   * A field: dims the content below and blocks touches on it while the field is being edited and still empty (once
   * there is text the content — the results — takes taps, as iOS); a tap on the dim (or the screen reader's escape
   * gesture) blurs the field and calls `onCancel`. Default false.
   */
  obscuresBackground?: boolean;
}

/** The scroll edge under the header: `soft` (a blurred fade), `hard` (an opaque edge) or `none`. */
export type HeaderScrollEdge = 'soft' | 'hard' | 'none';

/** AppHeader core contract: shared by iOS and Android. */
export interface AppHeaderCoreProps extends AstryxSharedBaseProps {
  /** The screen's title (its heading). Inside a stack it is also the next screen's Back. */
  title: string;
  /**
   * `standard` (default: the bar, with the large title under it when `titleDisplayMode` is `large`) or `floating` (the
   * large title shrinks into a row of glass circles as the screen scrolls: nothing is drawn behind the controls).
   * `large` and `inline` are the deprecated spellings of `standard` with that `titleDisplayMode`.
   */
  variant?: 'standard' | 'floating' | 'large' | 'inline';
  /**
   * `inline` (default: the bar's title only) or `large` (a large title under the bar, collapsing into the bar's title as
   * the screen scrolls). A header written with the deprecated props keeps their large default.
   */
  titleDisplayMode?: 'large' | 'inline';
  /** A line under the title. */
  subtitle?: string;
  /**
   * A menu on the title (places or modes); the title then opens it. DropdownMenu's option list (rows, groups, dividers,
   * actions, checked rows), or the shorthand `{options, value, onChange, title}` for a single choice among places.
   */
  titleMenu?: DropdownMenuOption[] | HeaderTitleMenu;
  /** The title menu's visible title. @deprecated Use `titleMenu.title`. Removed in 0.2.0. */
  titleMenuTitle?: string;
  /**
   * Floating variant: items the title menu gains once collapsed, after a divider (where a leaving button's action goes).
   * @deprecated Give `titleMenu` its rows from `onCollapsedChange` (the collapsed state is the app's). Removed in 0.2.0.
   */
  collapsedTitleMenu?: DropdownMenuOption[];
  /**
   * `standard`: custom content in the bar's title position instead of the words (a picture plus a name, as a
   * conversation's title). It takes the title's place, centring and width cap (iOS: it moves off centre, then
   * truncates, only when the bar items need the room) and sits on the bar's scroll edge like the words. `title` stays the
   * screen's name (the large title's words, and what the content should say); `subtitle` and `titleMenu` are not drawn
   * in the bar then. Rendered twice: once invisibly to measure it, so it must be pure.
   */
  titleContent?: React.ReactNode;
  /** The title's spoken name when it opens a menu ("Library, places"; it should contain the title's words). */
  titleAccessibilityLabel?: string;
  /**
   * The bar's leading content (a sidebar toggle, an avatar): IconButton, Button, ButtonGroup and DropdownMenu (its
   * `renderTrigger` drawing an IconButton) draw the bar's look (a 44 pt circle on the glass); any other element is hosted in the bar as
   * given. A Badge around one of those buttons (`<Badge isDot><IconButton … /></Badge>`, or a count) is the
   * glyph's badge in the bar's look (the accent dot on the glyph's corner; the badge's `variant` and `placement` are not
   * read there). Inside a stack, Back comes first on its own. `floating`: the top row's leading end (the app's mark).
   */
  startContent?: React.ReactNode;
  /** The bar's trailing content, read as `startContent` (`floating`: the top row's buttons). A ButtonGroup draws one glass capsule. */
  endContent?: React.ReactNode;
  /** The bar's leading item data. @deprecated Use `startContent`. Removed in 0.2.0. */
  leading?: BarButtonItem[];
  /** The bar's trailing item data. @deprecated Use `endContent`. Removed in 0.2.0. */
  trailing?: BarButtonItem[];
  /**
   * Icon buttons beside the search field, at its trailing side (IconButton, or a DropdownMenu whose trigger is an
   * IconButton; read as `endContent`). `standard`: the field narrows to make room for them (iOS: 44 pt glass circles
   * 8 pt apart; Android: 48 dp icon buttons); when the header collapses they join the bar after the search button and
   * before `endContent`, in one glass capsule with `endContent`'s icon buttons on iOS. `floating`: the controls row
   * beside the field, rising into the collapsed row (as `controls` did).
   */
  searchEndContent?: React.ReactNode;
  /**
   * The controls row beside the search field. @deprecated Use `searchEndContent` (the same buttons, now drawn by both
   * variants; item data is deprecated too). Removed in 0.2.0.
   */
  controls?: React.ReactNode | BarButtonItem[];
  /** @deprecated Use `startContent` (`floating`: the app's mark at the top row's leading end). Removed in 0.2.0. */
  mark?: React.ReactNode;
  /**
   * The search field under the title: a `<SearchInput …/>` element (its label, placeholder, value, onChange, onEnter,
   * onCancel, cancelLabel, onFocus, onBlur). The header adds Cancel (Back on Android) while it is edited. As the screen
   * scrolls the field keeps its whole capsule, rises with its row and fades; past the row's middle a search button
   * materializes in the bar (with `searchEndContent`'s buttons), which scrolls back to the top and focuses the field.
   * `floating`: the field is drawn in the controls row and edited there (its own Cancel, clear button and end content);
   * while it is edited the header keeps its resting layout, while it shows Cancel the controls row's buttons leave, and
   * the collapsed Search circle brings the field back and focuses it. The description object is deprecated (`floating`: `{placeholder, onPress}` starts the app's own search).
   */
  search?: React.ReactElement | HeaderSearch;
  /** The scroll edge under the bar. Default `soft` (`none` for `floating`, whose controls float with nothing behind them). */
  scrollEdge?: HeaderScrollEdge;
  /**
   * The scroll the header collapses with: a chrome scroll source (`useChromeScroll()`, `createChromeScroll()`) or a
   * scroll offset. Default: the screen's. Given, the header draws in place (it does not become a stack screen's bar).
   */
  collapseWith?: ChromeScroll | Animated.Value;
  /** @deprecated Use `collapseWith`. Removed in 0.2.0. */
  scrollSource?: ChromeScroll;
  /** @deprecated Use `collapseWith`. Removed in 0.2.0. */
  scrollY?: Animated.Value;
  /**
   * React Native only. Inside a stack: `auto` (default) follows the stack (the platform's bar under `render="system"`,
   * the drawn bar otherwise); `system` asks for the platform's bar; `drawn` draws this header over the screen with the
   * platform's bar hidden. Outside a stack the header is always drawn (the platform has no bar to give it).
   */
  render?: 'auto' | 'system' | 'drawn';
  /** `screen` (default): laid over the top of its parent under the safe area (the content scrolls under it). `inline`: in the layout flow, never a stack screen's bar. */
  placement?: 'screen' | 'inline';
  /**
   * Called with the header's resting height from its parent's top (the safe area included), for the content's top inset.
   * Not called under the platform's bar (`render="system"` in a stack), which insets the screen's content itself.
   */
  onHeightChange?: (height: number) => void;
  /**
   * Called when the header crosses into or out of its collapsed state as the screen scrolls (only at the crossings, never
   * on mount): `standard` with a search row, once the scroll passes the middle of the search row (the buttons join the
   * bar); `standard` large with no search row, once the large title is 80 % gone; `standard` inline with no search row,
   * never; `floating`, past half its collapse.
   */
  onCollapsedChange?: (collapsed: boolean) => void;
}

export const APP_HEADER_CONTRACT: ContractData = {
  name: 'AppHeader',
  baseTarget: 'root',
  core: {
    title: {kind: 'string', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['standard', 'floating', 'large', 'inline'],
      default: 'standard',
    },
    titleDisplayMode: {
      kind: 'enum',
      required: false,
      values: ['large', 'inline'],
      default: 'inline',
    },
    subtitle: {kind: 'string', required: false},
    titleMenu: {kind: 'named', required: false},
    titleContent: {kind: 'content', required: false},
    titleMenuTitle: {kind: 'string', required: false},
    collapsedTitleMenu: {kind: 'array', required: false},
    titleAccessibilityLabel: {kind: 'string', required: false},
    startContent: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    leading: {kind: 'array', required: false},
    trailing: {kind: 'array', required: false},
    searchEndContent: {kind: 'content', required: false},
    controls: {kind: 'content', required: false},
    mark: {kind: 'content', required: false},
    search: {kind: 'named', required: false},
    scrollEdge: {
      kind: 'enum',
      required: false,
      values: ['soft', 'hard', 'none'],
      default: 'soft',
    },
    collapseWith: {kind: 'named', required: false},
    scrollSource: {kind: 'named', required: false},
    scrollY: {kind: 'named', required: false},
    render: {
      kind: 'enum',
      required: false,
      values: ['auto', 'system', 'drawn'],
      default: 'auto',
    },
    placement: {
      kind: 'enum',
      required: false,
      values: ['screen', 'inline'],
      default: 'screen',
    },
    onHeightChange: {kind: 'fn', required: false},
    onCollapsedChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};

export type {
  /** @deprecated Renamed `AppHeaderCoreProps`. Removed in 0.2.0. */
  AppHeaderCoreProps as HeaderCoreProps,
};
export {
  /** @deprecated Renamed `APP_HEADER_CONTRACT`. Removed in 0.2.0. */
  APP_HEADER_CONTRACT as HEADER_CONTRACT,
};
