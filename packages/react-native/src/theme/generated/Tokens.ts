// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's theme data (scripts/theme/themes.config.mjs names the themes).
// Source: @astryxdesign/core 0.7.25, @astryxdesign/theme-neutral 0.7.25, @astryxdesign/theme-stone 0.7.25, @astryxdesign/theme-matcha 0.7.25, @astryxdesign/theme-gothic 0.7.25, @astryxdesign/theme-chocolate 0.7.25, @astryxdesign/theme-butter 0.7.25, @astryxdesign/theme-y2k 0.7.25 (build-time devDependencies of the repository's doc app).
import type {BoxShadowValue} from 'react-native';
import type {
  ComponentOverrideReport,
  ThemeComponentOverrides,
} from '../componentOverrideTypes';
import type {ThemeNativeDefaults} from '../themeNative';
import type {ThemeSprings} from '../springs';

/** `#rrggbbaa`. Every published theme resolves inside sRGB. */
export type ColorValue = `#${string}`;
export type FontWeightValue =
  100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
export interface TypeStyleTokens {
  readonly size: number;
  readonly weight: FontWeightValue;
  /** Line-height multiplier. */
  readonly leading: number;
}

/** Colours: `--color-<rest>` → camelCase, `#rrggbbaa`. */
export interface ColorTokens {
  readonly accent: ColorValue;
  readonly accentMuted: ColorValue;
  readonly backgroundBlue: ColorValue;
  readonly backgroundBody: ColorValue;
  readonly backgroundCard: ColorValue;
  readonly backgroundCyan: ColorValue;
  readonly backgroundErrorInverted: ColorValue;
  readonly backgroundGray: ColorValue;
  readonly backgroundGreen: ColorValue;
  readonly backgroundInverted: ColorValue;
  readonly backgroundMuted: ColorValue;
  readonly backgroundOrange: ColorValue;
  readonly backgroundPink: ColorValue;
  readonly backgroundPopover: ColorValue;
  readonly backgroundPurple: ColorValue;
  readonly backgroundRed: ColorValue;
  readonly backgroundSurface: ColorValue;
  readonly backgroundTeal: ColorValue;
  readonly backgroundYellow: ColorValue;
  readonly border: ColorValue;
  readonly borderBlue: ColorValue;
  readonly borderControl: ColorValue;
  readonly borderCyan: ColorValue;
  readonly borderEmphasized: ColorValue;
  readonly borderError: ColorValue;
  readonly borderGray: ColorValue;
  readonly borderGreen: ColorValue;
  readonly borderInfo: ColorValue;
  readonly borderOrange: ColorValue;
  readonly borderPink: ColorValue;
  readonly borderPurple: ColorValue;
  readonly borderRed: ColorValue;
  readonly borderSuccess: ColorValue;
  readonly borderTeal: ColorValue;
  readonly borderWarning: ColorValue;
  readonly borderYellow: ColorValue;
  readonly dataBlue1: ColorValue;
  readonly dataBlue2: ColorValue;
  readonly dataBlue3: ColorValue;
  readonly dataBlue4: ColorValue;
  readonly dataBlue5: ColorValue;
  readonly dataCategoricalBlue: ColorValue;
  readonly dataCategoricalBrown: ColorValue;
  readonly dataCategoricalCyan: ColorValue;
  readonly dataCategoricalGreen: ColorValue;
  readonly dataCategoricalIndigo: ColorValue;
  readonly dataCategoricalOrange: ColorValue;
  readonly dataCategoricalPink: ColorValue;
  readonly dataCategoricalPurple: ColorValue;
  readonly dataCategoricalRed: ColorValue;
  readonly dataCategoricalTeal: ColorValue;
  readonly dataGray1: ColorValue;
  readonly dataGray2: ColorValue;
  readonly dataGray3: ColorValue;
  readonly dataGray4: ColorValue;
  readonly dataGray5: ColorValue;
  readonly dataNeutral: ColorValue;
  readonly dataOrange1: ColorValue;
  readonly dataOrange2: ColorValue;
  readonly dataOrange3: ColorValue;
  readonly dataOrange4: ColorValue;
  readonly dataOrange5: ColorValue;
  readonly dataPink1: ColorValue;
  readonly dataPink2: ColorValue;
  readonly dataPink3: ColorValue;
  readonly dataPink4: ColorValue;
  readonly dataPink5: ColorValue;
  readonly dataPurple1: ColorValue;
  readonly dataPurple2: ColorValue;
  readonly dataPurple3: ColorValue;
  readonly dataPurple4: ColorValue;
  readonly dataPurple5: ColorValue;
  readonly dataRed1: ColorValue;
  readonly dataRed2: ColorValue;
  readonly dataRed3: ColorValue;
  readonly dataRed4: ColorValue;
  readonly dataRed5: ColorValue;
  readonly dataShamrock1: ColorValue;
  readonly dataShamrock2: ColorValue;
  readonly dataShamrock3: ColorValue;
  readonly dataShamrock4: ColorValue;
  readonly dataShamrock5: ColorValue;
  readonly dataTeal1: ColorValue;
  readonly dataTeal2: ColorValue;
  readonly dataTeal3: ColorValue;
  readonly dataTeal4: ColorValue;
  readonly dataTeal5: ColorValue;
  readonly dataYellow1: ColorValue;
  readonly dataYellow2: ColorValue;
  readonly dataYellow3: ColorValue;
  readonly dataYellow4: ColorValue;
  readonly dataYellow5: ColorValue;
  readonly error: ColorValue;
  readonly errorMuted: ColorValue;
  readonly iconAccent: ColorValue;
  readonly iconBlue: ColorValue;
  readonly iconCyan: ColorValue;
  readonly iconDisabled: ColorValue;
  readonly iconError: ColorValue;
  readonly iconGray: ColorValue;
  readonly iconGreen: ColorValue;
  readonly iconInfo: ColorValue;
  readonly iconOrange: ColorValue;
  readonly iconPink: ColorValue;
  readonly iconPrimary: ColorValue;
  readonly iconPurple: ColorValue;
  readonly iconRed: ColorValue;
  readonly iconSecondary: ColorValue;
  readonly iconSuccess: ColorValue;
  readonly iconTeal: ColorValue;
  readonly iconWarning: ColorValue;
  readonly iconYellow: ColorValue;
  readonly info: ColorValue;
  readonly infoMuted: ColorValue;
  readonly neutral: ColorValue;
  readonly onAccent: ColorValue;
  readonly onDark: ColorValue;
  readonly onError: ColorValue;
  readonly onErrorMuted: ColorValue;
  readonly onInfo: ColorValue;
  readonly onInfoMuted: ColorValue;
  readonly onLight: ColorValue;
  readonly onSuccess: ColorValue;
  readonly onSuccessMuted: ColorValue;
  readonly onWarning: ColorValue;
  readonly onWarningMuted: ColorValue;
  readonly overlay: ColorValue;
  readonly overlayHover: ColorValue;
  readonly overlayPressed: ColorValue;
  readonly shadow: ColorValue;
  readonly skeleton: ColorValue;
  readonly success: ColorValue;
  readonly successMuted: ColorValue;
  readonly syntaxAdded: ColorValue;
  readonly syntaxAddedMarker: ColorValue;
  readonly syntaxAttribute: ColorValue;
  readonly syntaxBackground: ColorValue;
  readonly syntaxComment: ColorValue;
  readonly syntaxConstant: ColorValue;
  readonly syntaxDiffHeader: ColorValue;
  readonly syntaxFunction: ColorValue;
  readonly syntaxKeyword: ColorValue;
  readonly syntaxNumber: ColorValue;
  readonly syntaxOperator: ColorValue;
  readonly syntaxProperty: ColorValue;
  readonly syntaxPunctuation: ColorValue;
  readonly syntaxRemoved: ColorValue;
  readonly syntaxRemovedMarker: ColorValue;
  readonly syntaxString: ColorValue;
  readonly syntaxTag: ColorValue;
  readonly syntaxType: ColorValue;
  readonly syntaxVariable: ColorValue;
  readonly textAccent: ColorValue;
  readonly textBlue: ColorValue;
  readonly textCyan: ColorValue;
  readonly textDisabled: ColorValue;
  readonly textError: ColorValue;
  readonly textGray: ColorValue;
  readonly textGreen: ColorValue;
  readonly textInfo: ColorValue;
  readonly textOrange: ColorValue;
  readonly textPink: ColorValue;
  readonly textPrimary: ColorValue;
  readonly textPurple: ColorValue;
  readonly textRed: ColorValue;
  readonly textSecondary: ColorValue;
  readonly textSuccess: ColorValue;
  readonly textTeal: ColorValue;
  readonly textWarning: ColorValue;
  readonly textYellow: ColorValue;
  readonly tintHover: ColorValue;
  readonly track: ColorValue;
  readonly warning: ColorValue;
  readonly warningMuted: ColorValue;
}

/** Spacing: `--spacing-<n>` → `s<n>` (`-` → `_`), dp. */
export interface SpaceTokens {
  readonly s0: number;
  readonly s0_5: number;
  readonly s1: number;
  readonly s10: number;
  readonly s11: number;
  readonly s12: number;
  readonly s1_5: number;
  readonly s2: number;
  readonly s3: number;
  readonly s4: number;
  readonly s5: number;
  readonly s6: number;
  readonly s7: number;
  readonly s8: number;
  readonly s9: number;
}

/** Radii: `--radius-<name>`, dp. */
export interface RadiusTokens {
  readonly chat: number;
  readonly container: number;
  readonly element: number;
  readonly full: number;
  readonly inner: number;
  readonly none: number;
  readonly page: number;
}

/** Element sizes and border width, dp. */
export interface SizeTokens {
  readonly borderWidth: number;
  readonly elementLg: number;
  readonly elementMd: number;
  readonly elementSm: number;
  /** Button's own md height (`--size-button-md`), set by a platform rule (Neutral on iOS and Android); unset, Button md is `elementMd` (40 on Android). */
  readonly buttonMd?: number;
}

/** Shadows: React Native `boxShadow` layers (New Architecture). */
export interface ShadowTokens {
  readonly high: readonly BoxShadowValue[];
  readonly insetError: readonly BoxShadowValue[];
  readonly insetHover: readonly BoxShadowValue[];
  readonly insetSelected: readonly BoxShadowValue[];
  readonly insetSuccess: readonly BoxShadowValue[];
  readonly insetWarning: readonly BoxShadowValue[];
  readonly low: readonly BoxShadowValue[];
  readonly med: readonly BoxShadowValue[];
}

/** Durations in ms; `easeStandard` = Easing.bezier arguments. */
export interface MotionTokens {
  readonly easeStandard: readonly [number, number, number, number];
  readonly exit: number;
  readonly fast: number;
  readonly fastMax: number;
  readonly fastMin: number;
  readonly medium: number;
  readonly mediumMax: number;
  readonly mediumMin: number;
  readonly slow: number;
  readonly slowMax: number;
  readonly slowMin: number;
}

/** Hardware-keyboard focus ring. */
export interface FocusTokens {
  readonly outlineColor: ColorValue;
  readonly outlineOffset: number;
  readonly outlineWidth: number;
}

/** Families are CSS stacks in order; sizes in dp; weights numeric; type styles per `text-<style>-*`. */
export interface FontTokens {
  readonly family: {
    readonly body: readonly string[];
    readonly code: readonly string[];
    readonly heading: readonly string[];
  };
  readonly size: {
    readonly base: number;
    readonly lg: number;
    readonly s2xl: number;
    readonly s2xs: number;
    readonly s3xl: number;
    readonly s3xs: number;
    readonly s4xl: number;
    readonly s4xs: number;
    readonly s5xl: number;
    readonly sm: number;
    readonly xl: number;
    readonly xs: number;
  };
  readonly weight: {
    readonly bold: FontWeightValue;
    readonly medium: FontWeightValue;
    readonly normal: FontWeightValue;
    readonly semibold: FontWeightValue;
  };
  readonly body: TypeStyleTokens;
  readonly code: TypeStyleTokens;
  readonly display1: TypeStyleTokens;
  readonly display2: TypeStyleTokens;
  readonly display3: TypeStyleTokens;
  readonly heading1: TypeStyleTokens;
  readonly heading2: TypeStyleTokens;
  readonly heading3: TypeStyleTokens;
  readonly heading4: TypeStyleTokens;
  readonly heading5: TypeStyleTokens;
  readonly heading6: TypeStyleTokens;
  readonly label: TypeStyleTokens;
  readonly large: TypeStyleTokens;
  readonly supporting: TypeStyleTokens;
}

export interface Tokens {
  readonly color: ColorTokens;
  readonly space: SpaceTokens;
  readonly radius: RadiusTokens;
  readonly size: SizeTokens;
  readonly font: FontTokens;
  readonly shadow: ShadowTokens;
  readonly motion: MotionTokens;
  readonly focus: FocusTokens;
}

export type DeepPartial<T> = {
  readonly [K in keyof T]?: T[K] extends ReadonlyArray<unknown>
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

/**
 * A theme adaptation rule as data; the provider applies it when every condition holds (pointer is always coarse on a
 * phone; `platform` names the Astryx surface the bundle runs on: `ios` and `android` a native app, `web` a browser).
 * A platform rule holds at every width and carries the theme's phone values; the bars do not take it (CoreSizeScope).
 */
export interface TokenAdaptation {
  readonly when: {
    readonly pointer?: 'coarse' | 'fine';
    readonly widthBelow?: number;
    readonly platform?: 'ios' | 'android' | 'web';
  };
  readonly light: DeepPartial<Tokens>;
  readonly dark: DeepPartial<Tokens>;
  /**
   * Component overrides for the rule's platform or condition, in the theme's `components` shape. Accepted; not
   * applied by the React Native runtime yet (native component writes of a platform rule come with the contracts
   * mechanism): in development the provider warns once per theme and rule while such a rule holds.
   */
  readonly components?: ThemeComponentOverrides;
}

/** One theme as generated: light, dark, adaptation layers, on-media overrides (MediaTheme), theme-local values. */
export interface ThemeDefinition {
  /** The defineTheme name (`default` for core defaults). */
  readonly name: string;
  readonly light: Tokens;
  readonly dark: Tokens;
  readonly adaptations: readonly TokenAdaptation[];
  /** Applied over `dark` for content on a dark surface (core onDark). */
  readonly onDark: DeepPartial<Tokens>;
  /** Applied over `light` for content on a light surface (core onLight). */
  readonly onLight: DeepPartial<Tokens>;
  /** Theme-local tokens by exact custom-property name; only code written for that theme reads them. */
  readonly local: {
    readonly light: Readonly<Record<string, string | number>>;
    readonly dark: Readonly<Record<string, string | number>>;
  };
  /**
   * Upstream `components` overrides as React Native style data (DECISIONS I13), merged as the last style layer of each
   * component by useComponentOverrides(). Optional so a hand-built definition needs none; generated themes always carry it.
   */
  readonly components?: ThemeComponentOverrides;
  /** What the generator could not apply (unsupported), took from literal upstream colours, restated or approximated. */
  readonly componentReport?: ComponentOverrideReport;
  /**
   * Applied over `light` / `dark` while the system Increase Contrast setting is on. Optional: published themes carry
   * none; a hand-written theme (iOS Default) sets its platform's higher-contrast values here.
   */
  readonly increasedContrast?: {
    readonly light: DeepPartial<Tokens>;
    readonly dark: DeepPartial<Tokens>;
  };
  /** The theme's own native defaults (presentation seam, icon source, platforms it is offered on); see themeNative.ts. */
  readonly native?: ThemeNativeDefaults;
  /** The theme's retuned motion springs, in (duration, bounce) form (LIBRARY ADDITION; see springs.ts); unset presets keep the library's. */
  readonly springs?: ThemeSprings;
}
