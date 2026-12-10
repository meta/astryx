// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The router-agnostic core of `@astryxdesign/react-native/navigation-legacy`: token → option values, the colour and
 * font bridge, href routing decisions, screen scroll helpers and the insets bridge. No navigator import: the React
 * Navigation entry (`.`) and any other router binding shape these into their own option types. Also
 * reachable as `@astryxdesign/react-native/navigation-legacy/core` for another router. See README.md.
 * @packageDocumentation
 * @deprecated Migrate to the Astryx router (`@astryxdesign/react-native/navigation`). Removed no earlier than the minor
 * after the Android native stack host ships. Until then it is Android's only stack.
 */
export {
  chromeAppearance,
  hex,
  parseColor,
  relativeLuminance,
  statusBarStyleOn,
} from './color';
export type {RGB} from './color';
export {
  chatHeaderValues,
  DEFAULT_LARGE_TITLE_TYPE,
  hasScrollEdgeEffects,
  labelFace,
  largeTitleFont,
  navigationColors,
  navigationFonts,
  NO_SCROLL_EDGE_EFFECTS,
  SCROLL_EDGE_EFFECTS,
  searchBarValues,
  SHEET_DETENTS,
  sheetValues,
  stackValues,
  TAB_BAR_MINIMIZE_BEHAVIOR,
  tabValues,
  themeIconSource,
  weightString,
} from './options';
export type {
  AstryxChatHeaderValues,
  AstryxIconSource,
  AstryxLargeTitleType,
  AstryxSearchBarValues,
  AstryxSheetValues,
  AstryxStackValues,
  AstryxTabValues,
  AstryxThemeColors,
  AstryxThemeFont,
  AstryxThemeFonts,
  FontWeightString,
} from './options';
export {createHrefOpener, hrefTarget, inAppPath} from './linking';
export type {AstryxHrefTarget, AstryxLinking} from './linking';
export {
  ScreenFill,
  ScreenScroll,
  useRevealTopInset,
  useScreenScrollProps,
} from './screen';
export type {
  ScreenRefresh,
  ScreenScrollComponentProps,
  ScreenScrollProps,
} from './screen';
export {
  AstryxInsetsProvider,
  TabBarChromeListener,
  tabBarChrome,
  useAstryxInsets,
  useDockedBarClearance,
  useTabBarChrome,
} from './insets';
export {AstryxDockedBarBand} from './dockedBar';
export type {AstryxDockedBarBandProps} from './dockedBar';
export type {AstryxInsets} from './insets';

// The entry-level tag above is invisible to editors; say it once where the entry is imported (the React Navigation
// entry imports this folder's modules, not this index, so importing `./navigation-legacy` does not say it twice).
if (__DEV__)
  console.warn(
    '[astryx] @astryxdesign/react-native/navigation-legacy/core is deprecated: migrate to the Astryx router (@astryxdesign/react-native/navigation). Removed no earlier than the minor after the Android native stack host ships.',
  );
