// Copyright (c) Meta Platforms, Inc. and affiliates.

// Root-barrel exports of src/theme (rn-library.md section 3.3). The doc site finds AstryxProvider and the
// generated themes by name here. Everything else in this folder is library-internal.
export {AstryxProvider} from './AstryxProvider';
export type {AstryxProviderProps} from './AstryxProvider';
export {
  tokenOverridesFromCssVariables,
  withTokenOverrides,
} from './tokenOverrides';
/** Bars an app draws itself keep their pre-platform-layer sizes and type inside it (docs/architecture/proposals/neutral-mobile-sizing.md). */
export {CoreSizeScope} from '../internal/mobileSizing';
export type {ThemeTokenOverrides} from './tokenOverrides';
export {useAstryx} from './useAstryx';
export type {Astryx} from './useAstryx';
export {textStyle, textRamp} from './typography';
// Motion springs in Apple's (duration, bounce) form (LIBRARY ADDITION): presets, conversion, the theme-tuned hook.
export {
  ASTRYX_SPRINGS,
  SPRING_REST_POINTS,
  SPRING_REST_UNITLESS,
  relativeVelocity,
  springConfig,
  springPhysics,
  springSettleTime,
  springTimingCurve,
} from './springs';
export type {
  AstryxSpring,
  AstryxSpringName,
  SpringConfig,
  SpringConfigOptions,
  ThemeSprings,
} from './springs';
export {useSpring, whenLogicallyComplete} from './useSpring';
export type {SpringMotion} from './useSpring';
export type {FontRegistry, FontResolver} from './fonts';
// The generated themes and their list (scripts/theme/themes.config.mjs order; the theme generator's `--check` fails
// when a configured theme is missing here). Core token defaults are the internal base layer
// (src/theme/internal/state.ts), not a theme.
export {
  ALL_ASTRYX_THEMES,
  ASTRYX_THEMES,
  butterTheme,
  chocolateTheme,
  gothicTheme,
  iosDefaultTheme,
  matchaTheme,
  neutralTheme,
  stoneTheme,
  y2kTheme,
} from './generated/themes';
export type {AstryxThemeEntry, AstryxThemeName} from './generated/themes';
// Which themes a platform offers (iOS Default is iOS-only) and a theme's own native defaults.
export {
  FALLBACK_THEME,
  isThemeOffered,
  offeredTheme,
  offeredThemes,
} from './offered';
export type {
  ThemeElevated,
  ThemeHapticKind,
  ThemeHapticToken,
  ThemeHaptics,
  ThemeNativeDefaults,
  ThemeNativePresentation,
  ThemePlatform,
} from './themeNative';
export {syntaxThemes} from './generated/syntaxPresets';
export type {SyntaxThemePresetName} from './generated/syntaxPresets';
export type {
  ColorTokens,
  ColorValue,
  DeepPartial,
  FocusTokens,
  FontTokens,
  FontWeightValue,
  MotionTokens,
  RadiusTokens,
  ShadowTokens,
  SizeTokens,
  SpaceTokens,
  ThemeDefinition,
  TokenAdaptation,
  Tokens,
  TypeStyleTokens,
} from './generated/Tokens';
export type {
  ComponentOverrideReport,
  ComponentOverrideRule,
  UnsupportedOverrideKind,
  OverrideColor,
  OverrideCurrentColor,
  OverrideIconStyle,
  OverrideLength,
  OverrideModeValue,
  OverrideRootStyle,
  OverrideTextStyle,
  OverrideTokenRef,
  OverrideTrackStyle,
  ThemeComponentOverrides,
} from './componentOverrideTypes';
export {COMPONENT_OVERRIDE_TARGETS} from './generated/componentTargets';
export type {ComponentOverrideTarget} from './generated/componentTargets';
export type {
  SyntaxColors,
  SyntaxThemeDefinition,
  SyntaxTokenKey,
  SyntaxTokenValue,
  DiffSyntaxTokenKey,
} from './syntaxTypes';
export {Theme} from './Theme';
export type {ThemeProps} from './Theme';
export {THEME_CONTRACT} from './Theme.contract';
export type {ThemeCoreProps} from './Theme.contract';
export {MediaTheme} from './MediaTheme';
export type {MediaThemeProps} from './MediaTheme';
export {MEDIA_THEME_CONTRACT} from './MediaTheme.contract';
export type {MediaThemeCoreProps} from './MediaTheme.contract';
export {SyntaxTheme, useSyntaxColors} from './SyntaxTheme';
export type {SyntaxThemeProps} from './SyntaxTheme';
export {SYNTAX_THEME_CONTRACT} from './SyntaxTheme.contract';
export type {SyntaxThemeCoreProps} from './SyntaxTheme.contract';
