// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Option helpers from Astryx tokens: `stackOptions(theme, overrides?)`,
 * `tabOptions(theme, overrides?)`, `sheetOptions`, `searchBarOptions`, `chatScreenOptions`, `titleMenuOptions`,
 * and `useNavigationOptions()` (whose `theme` is the navigation colours). They return the navigators' own option types; tokens give the
 * native bars tint and type, never paint or shape (iOS 26 Liquid Glass comes from UIKit). Ported from
 * packages/react-native-navigation (theme.ts, core/options.ts), which keeps its copy until the apps migrate.
 *
 * - Stack: large titles, transparent bars with soft scroll-edge effects on iOS 26+, the accent as tint, the `label` face
 *   for the inline title, a display face (token size × text scale) for the large title, the page fill as content, the
 *   status bar from the fill's luminance; on Android an opaque bar is the host's default.
 * - Tabs: accent / secondary tints and minimize-on-scroll (iOS 26+); tab icons are option data (`tabIcon(name)`).
 */
import React, {useMemo} from 'react';
import type {ColorValue} from 'react-native';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import type {DropdownMenuProps} from '../../DropdownMenu/DropdownMenu';
import {isIOS, isIOSAtLeast} from '../../platform/constants';
import {textFaceAtLeast, textStyle} from '../../theme/typography';
import type {TextStyleType} from '../../theme/typography';
import {useAstryx, type Astryx} from '../../theme/useAstryx';
import type {
  NavigationIcon,
  SearchBarOptions,
  StackOptions,
  TitleStyle,
} from '../stack/options';
import type {TabsOptions} from '../tabs/options';
import {withThemeSource} from '../core/themed';
import type {ThemeOptionSet} from '../core/themed';
import {chromeAppearance, hex, statusBarStyleOn} from './color';

/**
 * The display types a large title may take (an app may step down for a long name).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type LargeTitleType =
  'display-1' | 'display-2' | 'display-3' | {heading: 1};
/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export const DEFAULT_LARGE_TITLE_TYPE: LargeTitleType = 'display-2';

/**
 * The iOS 26+ scroll-edge effects of a stack screen's content.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export const SCROLL_EDGE_EFFECTS = {top: 'soft', bottom: 'soft'} as const;
/**
 * Every scroll-edge effect off (chat transcripts: an inverted list under an opaque bar).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export const NO_SCROLL_EDGE_EFFECTS = {
  top: 'hidden',
  bottom: 'hidden',
} as const;
/**
 * A sheet's stops as fractions of the screen: UIKit's medium and large detents.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export const SHEET_DETENTS: readonly number[] = [0.5, 1];
/** The native tab bar minimizes as the observed page scrolls down (iOS 26+). */
export const TAB_BAR_MINIMIZE_BEHAVIOR = 'onScrollDown' as const;

/** Whether the iOS 26+ scroll-edge effects apply (module-internal: the option helpers set them). */
function hasScrollEdgeEffects(): boolean {
  return isIOSAtLeast(26);
}

function weight(value: unknown): string {
  return String(value ?? '400');
}

/** The inline title's face: the `label` family at least semibold, as UIKit's inline title (the registry's nearest face). */
function labelFace(a: Astryx): TitleStyle {
  const {fontFamily, fontWeight} = textFaceAtLeast(a, 'label', 600);
  return {
    ...(fontFamily !== undefined ? {fontFamily} : null),
    fontWeight: weight(fontWeight),
  };
}

/**
 * The text scale the large title stops growing at: the largest standard Dynamic Type size (xxxLarge, 1.35×), as UIKit's
 * own large title does (the Large Content Viewer and the inline title carry larger text). Grown further, at AX5 on
 * iOS 26 the bar truncated short names ("Comp…") and a pushed page opened already collapsed, with no large title.
 */
export const LARGE_TITLE_MAX_TEXT_SCALE = 1.35;

/**
 * The large title's font: the type's family at least bold (UIKit's large title is bold; the theme's regular display face
 * read thin beside the system's), the registry's nearest face; size = token size × text scale, the scale held at
 * LARGE_TITLE_MAX_TEXT_SCALE.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function largeTitleFont(
  a: Astryx,
  type: LargeTitleType = DEFAULT_LARGE_TITLE_TYPE,
): TitleStyle {
  const {fontSize: size} = textStyle(a, type as TextStyleType);
  const {fontFamily, fontWeight} = textFaceAtLeast(
    a,
    type as TextStyleType,
    700,
  );
  const tokenSize = Number(size ?? 0) / (a.typeScale || 1);
  const fontSize =
    Math.round(
      tokenSize * Math.min(a.textScale, LARGE_TITLE_MAX_TEXT_SCALE) * 100,
    ) / 100;
  return {
    ...(fontFamily !== undefined ? {fontFamily} : null),
    fontWeight: weight(fontWeight),
    fontSize,
  };
}

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type StackOptionsOverrides = StackOptions & {
  largeTitleType?: LargeTitleType;
};

/** The Android bar's colours from the theme: the page colour at rest, the surface once scrolled (+ the border's hairline where they match). */
function androidHeaderStyle(
  a: Astryx,
): NonNullable<StackOptions['headerStyle']> {
  const c = a.tokens.color;
  const page = hex(c.backgroundBody);
  const surface = hex(c.backgroundSurface);
  return {
    backgroundColor: page,
    scrolledBackgroundColor: surface,
    ...(surface === page ? {scrolledBorderColor: hex(c.border)} : null),
  };
}

/**
 * Native stack options from tokens; `overrides` merge last.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function stackOptions(
  a: Astryx,
  overrides: StackOptionsOverrides = {},
): StackOptions {
  const {largeTitleType, ...rest} = overrides;
  const c = a.tokens.color;
  return {
    headerTransparent: isIOS(),
    headerShadowVisible: false,
    headerTintColor: hex(c.accent),
    headerTitleStyle: {...labelFace(a), color: hex(c.textPrimary)},
    headerLargeTitleStyle: {
      ...largeTitleFont(a, largeTitleType),
      color: hex(c.textPrimary),
    },
    headerBackButtonDisplayMode: 'default',
    contentStyle: {backgroundColor: hex(c.backgroundBody)},
    // Android: the Material bar in the theme's page colour (status-bar band included), not Material's default surface
    // tint, and once content scrolls under it the theme's surface (Material's lifted bar is a surface container;
    // StackScreen revision 18) — with the theme's border as a hairline at its edge when that surface is the page colour
    // (Chocolate light: the lift would not show otherwise); iOS keeps its transparent system bar.
    ...(isIOS() ? null : {headerStyle: androidHeaderStyle(a)}),
    statusBarStyle: statusBarStyleOn(c.backgroundBody, a.mode),
    ...(hasScrollEdgeEffects()
      ? {scrollEdgeEffects: {...SCROLL_EDGE_EFFECTS}}
      : null),
    ...rest,
  };
}

/**
 * A chat screen, as Messages: the system bar (no page-fill headerStyle, so iOS 26 keeps it clear with Liquid Glass items),
 * the transcript scrolling under it behind the soft top scroll-edge effect (iOS 26+), the page fill as content. The bottom
 * effect is hidden: the transcript ends at the docked composer, so a bottom edge would fade over nothing. Overrides merge
 * last.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function chatScreenOptions(
  a: Astryx,
  overrides: StackOptions = {},
): StackOptions {
  const fill = hex(a.tokens.color.backgroundBody);
  return {
    headerTransparent: false,
    contentStyle: {backgroundColor: fill},
    ...(hasScrollEdgeEffects()
      ? {scrollEdgeEffects: {top: 'soft', bottom: 'hidden'}}
      : null),
    ...overrides,
  };
}

/**
 * A `formSheet` route: two detents, the grabber, the surface fill, no header. Overrides merge last.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function sheetOptions(
  a: Astryx,
  overrides: StackOptions = {},
): StackOptions {
  return {
    presentation: 'formSheet',
    sheetAllowedDetents: [...SHEET_DETENTS],
    sheetGrabberVisible: true,
    headerShown: false,
    contentStyle: {backgroundColor: hex(a.tokens.color.backgroundSurface)},
    ...overrides,
  };
}

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type SearchBarOverrides = SearchBarOptions & {
  /** The query the screen filters by: the text as it changes, and '' whenever search ends (cancel, or an empty blur). */
  onQueryChange?: (query: string) => void;
};

/**
 * Search bar options with the iOS ending: cancel clears the filter, and so does a blur with an empty field.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function searchBarOptions(
  _a: Astryx,
  overrides: SearchBarOverrides = {},
): SearchBarOptions {
  const {onQueryChange, ...rest} = overrides;
  if (!onQueryChange) {
    return {hideWhenScrolling: false, ...rest};
  }
  let last: string | undefined;
  return {
    hideWhenScrolling: false,
    ...rest,
    onChangeText: text => {
      last = text;
      onQueryChange(text);
      rest.onChangeText?.(text);
    },
    onCancelButtonPress: () => {
      last = '';
      onQueryChange('');
      rest.onCancelButtonPress?.();
    },
    onBlur: () => {
      if (last !== undefined && last.trim() === '') {
        onQueryChange('');
      }
      rest.onBlur?.();
    },
  };
}

/** A tab icon as option data: the theme's glyph for `name` (the platform's symbol renderer draws it, tinted). */
export function tabIcon(name: string): NavigationIcon {
  return {glyph: name};
}

/** Native tab options from tokens; `overrides` merge last. */
export function tabOptions(
  a: Astryx,
  overrides: TabsOptions = {},
): TabsOptions {
  const c = a.tokens.color;
  return {
    tabBarActiveTintColor: hex(c.accent),
    tabBarInactiveTintColor: hex(c.textSecondary),
    tabBarMinimizeBehavior: TAB_BAR_MINIMIZE_BEHAVIOR,
    ...overrides,
  };
}

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type TitleMenu = {
  title: string;
  items?: DropdownMenuProps['items'];
} & Omit<DropdownMenuProps, 'button' | 'triggerLook' | 'items'>;

/**
 * A screen whose title opens a menu (the library's DropdownMenu in its title look, as UIKit's `titleMenu`): `title`
 * (the back button still reads it) and a `headerTitle` view. Spread after the stack's options.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function titleMenuOptions({
  title,
  items = [],
  ...menu
}: TitleMenu): TitleMenuScreenOptions {
  const options: TitleMenuScreenOptions = {
    title,
    headerTitle: () =>
      React.createElement(DropdownMenu, {
        alignment: 'center',
        ...menu,
        items,
        button: {label: title},
        triggerLook: 'title',
      } as DropdownMenuProps),
  };
  return options;
}

/** What `titleMenuOptions` gives a screen: its title and the title view. */
export interface TitleMenuScreenOptions extends Pick<
  StackOptions,
  'title' | 'headerTitle'
> {}

/**
 * The colours the drawn chrome reads (page fill, surfaces, text, accent) and the appearance the system chrome takes —
 * derived from the Astryx theme, not a second app theme (the navigators take every visual from the Astryx theme).
 */
export type NavigationTheme = {
  dark: boolean;
  colors: {
    primary: ColorValue;
    background: ColorValue;
    card: ColorValue;
    text: ColorValue;
    border: ColorValue;
    notification: ColorValue;
  };
};

/** The navigation colours from tokens; `dark` is the chrome appearance the page fill implies (read through `useNavigationOptions().theme`). */
export function navigationTheme(
  a: Astryx,
  mode: 'light' | 'dark' = chromeAppearance(a),
): NavigationTheme {
  const c = a.tokens.color;
  return {
    dark: mode === 'dark',
    colors: {
      primary: hex(c.accent),
      background: hex(c.backgroundBody),
      card: hex(c.backgroundSurface),
      text: hex(c.textPrimary),
      border: hex(c.border),
      notification: hex(c.error),
    },
  };
}

export type NavigationOptionsSet = {
  theme: NavigationTheme;
  stack: ThemeOptionSet<StackOptions>;
  tabs: ThemeOptionSet<TabsOptions>;
  sheet: ThemeOptionSet<StackOptions>;
};

/**
 * The theme, stack, tab and sheet options for the current Astryx value, memoised on it. `stack`, `tabs` and `sheet` are
 * theme option sets (core/themed.ts): given as an options input (`screenOptions={nav.stack}`), a stack screen with its
 * own `appearance` reads them in it. For changes on top, call `.with(…)` (`nav.tabs.with({lazy: false})`), which keeps
 * that; a spread copy (`{...nav.stack, title}`) is a plain value.
 */
export function useNavigationOptions(): NavigationOptionsSet {
  const a = useAstryx();
  return useMemo(
    () => ({
      theme: navigationTheme(a),
      stack: withThemeSource(stackOptions(a), theme => stackOptions(theme), a),
      tabs: withThemeSource(tabOptions(a), theme => tabOptions(theme), a),
      sheet: withThemeSource(sheetOptions(a), theme => sheetOptions(theme), a),
    }),
    [a],
  );
}
