// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `@astryxdesign/react-native/unstable/navigation`: the stack navigator's whole API (the navigator, its options and
 * option helpers, the composed header, the screen scroll helpers, its actions, router and types), in the package's lab
 * folder while the web's `NavigationStack` is in Lab. These names may change in any release, and move to `./navigation`
 * when the web's `NavigationStack` leaves Lab; each declaration carries `@experimental` in the open package. The rest of
 * the router (tabs, the root, insets, hooks, linking, router state) stays in `./navigation`.
 */

/** @experimental The stack navigator: `createStack<ParamList>()` returns `{Navigator, Screen, Group}`. */
export {createStack} from '../../src/navigation/stack/createStack';
/** @experimental */
export type {
  StackNavigatorProps,
  StackNavigatorSet,
} from '../../src/navigation/stack/createStack';
/** @experimental A stack screen's options and the header data they carry. */
export type {
  BarItem,
  HeaderProps,
  NavigationMenu,
  ScrollEdgeEffect,
  SearchBarOptions,
  StackOptions,
  TitleStyle,
} from '../../src/navigation/stack/options';
/** @experimental The composed stack header and its parts. */
export {
  StackHeader,
  StackHeaderButton,
  StackHeaderLargeTitle,
  StackHeaderSearch,
  StackHeaderTitle,
  stackHeaderOptions,
} from '../../src/navigation/stack/StackHeader';
/** @experimental */
export type {
  StackHeaderButtonProps,
  StackHeaderProps,
  StackHeaderSearchProps,
  StackHeaderTitleProps,
} from '../../src/navigation/stack/StackHeader';
/** @experimental Stack screen options from the Astryx theme. */
export {
  DEFAULT_LARGE_TITLE_TYPE,
  NO_SCROLL_EDGE_EFFECTS,
  SCROLL_EDGE_EFFECTS,
  SHEET_DETENTS,
  chatScreenOptions,
  largeTitleFont,
  searchBarOptions,
  sheetOptions,
  stackOptions,
  titleMenuOptions,
} from '../../src/navigation/chrome/options';
/** @experimental */
export type {
  LargeTitleType,
  SearchBarOverrides,
  StackOptionsOverrides,
  TitleMenu,
} from '../../src/navigation/chrome/options';
/** @experimental A stack screen's own scroll view and options: they clear the bars, collapse the large title and handle the keyboard. */
export {
  ScreenScroll,
  ScreenView,
  useScreenContentStyle,
  useScreenScrollProps,
} from '../../src/navigation/chrome/screen';
/** @experimental */
export type {
  ScreenRefresh,
  ScreenScrollComponentProps,
  ScreenScrollFill,
  ScreenScrollOptions,
  ScreenScrollProps,
  ScreenViewProps,
} from '../../src/navigation/chrome/screen';
/** @experimental The stack's actions (`push`, `pop`, `popTo`, `popToTop`, `replace`). */
export {StackActions} from '../../src/navigation/router/actions';
/** @experimental The stack's pure reducer, for tests and router adapters; apps use the navigator. */
export {stackRouter} from '../../src/navigation/router/stackRouter';
/** @experimental A stack screen's props, navigation prop and events. */
export type {
  StackActionsProp,
  StackEventMap,
  StackNavigationProp,
  StackScreenProps,
} from '../../src/navigation/core/types';
