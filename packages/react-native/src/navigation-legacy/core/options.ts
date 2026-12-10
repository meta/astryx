// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token → option builders shared by every router entry (`chrome: 'system'`, verdict O4). They return plain values the
 * React Navigation and other router entries shape into their own option types; nothing here imports a navigator.
 *
 * - Colours: accent, body, surface, text, border and error from tokens (`navigationColors`).
 * - Type: the four theme font slots from the body family through the app's font registry (`navigationFonts`), the
 *   `label` face for the inline title and tab labels (`labelFace`), a display face for the large title whose size is
 *   the token size × `a.textScale` (`largeTitleFont`; a custom `fontFamily` stops UIKit scaling the large title with
 *   Dynamic Type, probe P4).
 * - Native stack: a transparent header with soft scroll-edge effects on iOS 26+, large titles, the accent as tint, the
 *   page fill as content, the status bar from the fill's luminance; an opaque header in the page fill on Android.
 * - Form sheet: two detents, the grabber, the surface fill, no header. Search bar: token tints.
 * - Tabs: accent / secondary tints and the `label` face; on Android the surface fill, an accent-muted indicator and a
 *   pressed ripple (iOS 26 glass takes no background).
 *
 * Pure functions of the Astryx value. Exploration code, not a support claim.
 */
import {Platform} from 'react-native';
import type {ColorValue, TextStyle} from 'react-native';
import {textStyle} from '../../index';
import type {Astryx, IconName} from '../../index';
import {hex, statusBarStyleOn} from './color';

/** The display types a large title may take (the app may step down for a long name; see `largeTitleType`). */
export type AstryxLargeTitleType =
  'display-1' | 'display-2' | 'display-3' | {heading: 1};

/** The default large-title type: display-2 (the phone profile's 36 against UIKit's 34-point large title). */
export const DEFAULT_LARGE_TITLE_TYPE: AstryxLargeTitleType = 'display-2';

/** A navigator theme's font slot. */
export interface AstryxThemeFont {
  fontFamily: string;
  fontWeight: NonNullable<TextStyle['fontWeight']>;
}

/** The four font slots a navigator theme carries (React Navigation's and other routers' `Theme['fonts']`). */
export interface AstryxThemeFonts {
  regular: AstryxThemeFont;
  medium: AstryxThemeFont;
  bold: AstryxThemeFont;
  heavy: AstryxThemeFont;
}

/** The six colours a navigator theme carries. */
export interface AstryxThemeColors {
  primary: string;
  background: string;
  card: string;
  text: string;
  border: string;
  notification: string;
}

export type FontWeightString = NonNullable<TextStyle['fontWeight']> & string;

export function weightString(value: TextStyle['fontWeight']): FontWeightString {
  return String(value ?? '400') as FontWeightString;
}

/** Navigator theme colours from tokens: `primary` accent, `background` body, `card` surface, `text`, `border`, `notification` error. */
export function navigationColors(a: Astryx): AstryxThemeColors {
  const c = a.tokens.color;
  return {
    primary: hex(c.accent) as string,
    background: hex(c.backgroundBody) as string,
    card: hex(c.backgroundSurface) as string,
    text: hex(c.textPrimary) as string,
    border: hex(c.border) as string,
    notification: hex(c.error) as string,
  };
}

/** A face from the app's registry as a theme font; an unregistered stack keeps the base theme's family. */
function themeFont(
  a: Astryx,
  weight: 400 | 500 | 600 | 700,
  fallback: AstryxThemeFont,
): AstryxThemeFont {
  const face = a.fonts.resolve(a.tokens.font.family.body, weight);
  return {
    fontFamily: face.fontFamily ?? fallback.fontFamily,
    fontWeight: face.fontWeight as AstryxThemeFont['fontWeight'],
  };
}

/** The four font slots from the body family through the font registry, falling back to `base` (the router's default theme). */
export function navigationFonts(
  a: Astryx,
  base: AstryxThemeFonts,
): AstryxThemeFonts {
  return {
    regular: themeFont(a, 400, base.regular),
    medium: themeFont(a, 500, base.medium),
    bold: themeFont(a, 600, base.bold),
    heavy: themeFont(a, 700, base.heavy),
  };
}

/** The `label` face (inline title, tab labels) as family and weight. */
export function labelFace(a: Astryx): {
  fontFamily?: string;
  fontWeight: FontWeightString;
} {
  const label = textStyle(a, 'label');
  return {
    ...(label.fontFamily !== undefined ? {fontFamily: label.fontFamily} : null),
    fontWeight: weightString(label.fontWeight),
  };
}

/** The large title's font: family and weight from the registry, size = token size × text scale (Dynamic Type, probe P4). */
export function largeTitleFont(
  a: Astryx,
  type: AstryxLargeTitleType = DEFAULT_LARGE_TITLE_TYPE,
): {fontFamily?: string; fontWeight: string; fontSize: number} {
  const style = textStyle(a, type);
  // textStyle's size carries the app's override (a.typeScale); the native bar does no system scaling of its own once a
  // family is set, so the token size is scaled by the full text scale instead.
  const tokenSize = Number(style.fontSize ?? 0) / (a.typeScale || 1);
  return {
    ...(style.fontFamily !== undefined ? {fontFamily: style.fontFamily} : null),
    fontWeight: weightString(style.fontWeight),
    fontSize: Math.round(tokenSize * a.textScale * 100) / 100,
  };
}

/** The iOS 26+ scroll-edge effects of a stack screen's content (the stack values and `ScreenScrollTarget` share them). */
export const SCROLL_EDGE_EFFECTS = {top: 'soft', bottom: 'soft'} as const;

/** Whether this iOS has scroll-edge effects (26+). */
export function hasScrollEdgeEffects(): boolean {
  return (
    Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 26
  );
}

/** The native tab bar's minimize behavior (iOS 26+): it minimizes as the observed page scrolls down. */
export const TAB_BAR_MINIMIZE_BEHAVIOR = 'onScrollDown' as const;

/** The native stack values both routers' option types accept (their `NativeStackNavigationOptions` share these keys). */
export interface AstryxStackValues {
  headerTransparent: boolean;
  headerShadowVisible: false;
  headerLargeTitleEnabled: true;
  headerLargeTitleShadowVisible: false;
  headerTintColor: string;
  headerTitleStyle: {
    fontFamily?: string;
    fontWeight: FontWeightString;
    color: ColorValue;
  };
  headerLargeTitleStyle: {
    fontFamily?: string;
    fontWeight: string;
    fontSize: number;
    color: ColorValue;
  };
  headerBackButtonDisplayMode: 'default';
  contentStyle: {backgroundColor: ColorValue};
  statusBarStyle: 'light' | 'dark';
  scrollEdgeEffects?: {top: 'soft'; bottom: 'soft'};
  headerStyle?: {backgroundColor: string};
}

/** Native stack values from tokens (see the file comment). The entries merge their router's overrides over these. */
export function stackValues(
  a: Astryx,
  largeTitleType?: AstryxLargeTitleType,
): AstryxStackValues {
  const c = a.tokens.color;
  const ios = Platform.OS === 'ios';
  return {
    headerTransparent: ios,
    headerShadowVisible: false,
    headerLargeTitleEnabled: true,
    headerLargeTitleShadowVisible: false,
    headerTintColor: hex(c.accent) as string,
    headerTitleStyle: {...labelFace(a), color: hex(c.textPrimary)},
    headerLargeTitleStyle: {
      ...largeTitleFont(a, largeTitleType),
      color: hex(c.textPrimary),
    },
    headerBackButtonDisplayMode: 'default',
    contentStyle: {backgroundColor: hex(c.backgroundBody)},
    statusBarStyle: statusBarStyleOn(c.backgroundBody, a.mode),
    ...(hasScrollEdgeEffects()
      ? {scrollEdgeEffects: {...SCROLL_EDGE_EFFECTS}}
      : null),
    ...(ios
      ? null
      : {headerStyle: {backgroundColor: hex(c.backgroundBody) as string}}),
  };
}

/** Every iOS 26+ scroll-edge effect off (see `chatHeaderValues`). */
export const NO_SCROLL_EDGE_EFFECTS = {
  top: 'hidden',
  bottom: 'hidden',
  left: 'hidden',
  right: 'hidden',
} as const;

/** A chat screen's header values (`chatHeaderValues`). */
export interface AstryxChatHeaderValues {
  headerTransparent: false;
  headerStyle?: {backgroundColor: string};
  scrollEdgeEffects?: typeof NO_SCROLL_EDGE_EFFECTS;
}

/**
 * The header of a screen whose transcript is an inverted list (ChatMessageList: an RN FlatList flipped with a -1 y
 * scale), merged over the stack values: an opaque bar in the page fill on every platform, the transcript laid out below
 * it, and on iOS 26+ every edge effect off. A flipped list cannot scroll under a transparent bar cleanly: UIKit lays the
 * bar's top edge effect over the list's whole frame (M4: the AI assistant's transcript drew blurred under a white veil),
 * and the M4 replacement, a transparent bar with the system chrome material over a header-height spacer, drew a
 * frosted band with a hard bottom edge across the bubbles and smeared the bubbles beneath it into grey ghosts at the
 * status bar (Messages thread, build 13). The transcript's own scroll view still takes the edge effect off
 * through the navigation entry's `astryxChatScrollComponent` (react-native-screens finds a screen's scroll view for this
 * option only down its first children, which the transcript is not). No spacer is needed: the list starts below the bar.
 */
export function chatHeaderValues(a: Astryx): AstryxChatHeaderValues {
  if (Platform.OS !== 'ios') return {headerTransparent: false};
  return {
    headerTransparent: false,
    headerStyle: {
      backgroundColor: hex(a.tokens.color.backgroundBody) as string,
    },
    ...(hasScrollEdgeEffects()
      ? {scrollEdgeEffects: {...NO_SCROLL_EDGE_EFFECTS}}
      : null),
  };
}

/** A form sheet's detents as fractions of the screen: UIKit's medium (half) and large (full) detents. */
export const SHEET_DETENTS: readonly number[] = [0.5, 1];

export interface AstryxSheetValues {
  presentation: 'formSheet';
  sheetAllowedDetents: number[];
  sheetGrabberVisible: true;
  headerShown: false;
  contentStyle: {backgroundColor: ColorValue};
}

/** A `formSheet` route: `SHEET_DETENTS`, the grabber, the surface fill, no header. */
export function sheetValues(a: Astryx): AstryxSheetValues {
  return {
    presentation: 'formSheet',
    sheetAllowedDetents: [...SHEET_DETENTS],
    sheetGrabberVisible: true,
    headerShown: false,
    contentStyle: {backgroundColor: hex(a.tokens.color.backgroundSurface)},
  };
}

export interface AstryxSearchBarValues {
  hideWhenScrolling: false;
  tintColor: ColorValue;
  textColor: ColorValue;
  hintTextColor: ColorValue;
  headerIconColor: ColorValue;
}

/** Native search bar tints from tokens (`headerSearchBarOptions`). */
export function searchBarValues(a: Astryx): AstryxSearchBarValues {
  const c = a.tokens.color;
  return {
    hideWhenScrolling: false,
    tintColor: hex(c.accent),
    textColor: hex(c.textPrimary),
    hintTextColor: hex(c.textSecondary),
    headerIconColor: hex(c.textSecondary),
  };
}

export interface AstryxTabValues {
  /** The selected item's tint: the accent. */
  active: ColorValue;
  /** An unselected item's tint: the secondary text colour. */
  inactive: ColorValue;
  /** The `label` face. */
  label: {fontFamily?: string; fontWeight: FontWeightString};
  /** Android only: the bar's surface fill, the active indicator and the pressed ripple. */
  android?: {background: ColorValue; indicator: ColorValue; ripple: ColorValue};
}

/** Native tab bar values from tokens. Minimize-on-scroll (iOS 26+) is each entry's own option name. */
export function tabValues(a: Astryx): AstryxTabValues {
  const c = a.tokens.color;
  return {
    active: hex(c.accent),
    inactive: hex(c.textSecondary),
    label: labelFace(a),
    ...(Platform.OS === 'android'
      ? {
          android: {
            background: hex(c.backgroundSurface),
            indicator: hex(c.accentMuted),
            ripple: hex(c.overlayPressed),
          },
        }
      : null),
  };
}

export type AstryxIconSource = Extract<
  NonNullable<ReturnType<Astryx['icons']['resolve']>>,
  {kind: 'image'}
>['source'];

/**
 * An image the navigator can draw for `name`: an app-registered icon (`icons={{…}}` on the provider or the native theme's
 * `assetName`), or undefined. The built-in icons are vector glyphs since the vector-icons change — a React Navigation
 * tab bar or header item takes an image source, so a built-in name has no image here (the tab shows its label; pass an
 * SF Symbol or an app image where a glyph is wanted). This binding is deprecated; `./navigation` draws the library's Icon.
 */
export function themeIconSource(
  a: Astryx,
  name: IconName,
): AstryxIconSource | undefined {
  const resolved = a.icons.resolve(name);
  return resolved?.kind === 'image' ? resolved.source : undefined;
}
