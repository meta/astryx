// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Component-override data types (DECISIONS I13; proposal B §5.6). The generator (scripts/theme/component-overrides.mjs)
 * writes each theme's upstream `components` overrides in this shape; AstryxProvider's `components` prop and a native
 * theme's `components` take the same shape, so an app can add its own rules on top.
 */
import type {BoxShadowValue} from 'react-native';
import type {ComponentOverrideTarget} from './generated/componentTargets';
import type {ColorValue, FontWeightValue} from './generated/Tokens';

/** A token path resolved at runtime against the current tokens: '$color.textGreen', '$radius.full', '$space.s3'. */
export type OverrideTokenRef = `$${string}`;
/** A colour drawn in each appearance (an upstream `light-dark()` literal). */
export interface OverrideModeValue {
  readonly light: ColorValue;
  readonly dark: ColorValue;
}
/** The component's own word colour at this opacity (upstream `color-mix(in srgb, currentColor N%, transparent)`). */
export interface OverrideCurrentColor {
  readonly currentColor: number;
}
export type OverrideColor =
  | ColorValue
  | 'transparent'
  | OverrideTokenRef
  | OverrideModeValue
  | OverrideCurrentColor;
export type OverrideLength = number | OverrideTokenRef;

/** The frame of the component (its root view, or the surface that view draws). */
export interface OverrideRootStyle {
  readonly backgroundColor?: OverrideColor;
  readonly borderColor?: OverrideColor;
  /** One side's border colour (InputGroupText's divider toward the input). */
  readonly borderStartColor?: OverrideColor;
  readonly borderEndColor?: OverrideColor;
  readonly borderWidth?: OverrideLength;
  readonly borderStyle?: 'solid' | 'dashed' | 'dotted';
  readonly borderRadius?: OverrideLength;
  readonly padding?: OverrideLength;
  readonly paddingVertical?: OverrideLength;
  readonly paddingHorizontal?: OverrideLength;
  readonly minHeight?: OverrideLength;
  readonly boxShadow?: readonly BoxShadowValue[];
  /** Corner shape (iOS): `continuous` is Apple's squircle; a hand-written theme sets it (iOS Default). */
  readonly borderCurve?: 'circular' | 'continuous';
}
/** The component's words. A family is a CSS stack (or a family token) walked by the provider's font registry. */
export interface OverrideTextStyle {
  readonly color?: OverrideColor;
  readonly fontFamily?: readonly string[] | OverrideTokenRef;
  readonly fontWeight?: FontWeightValue | OverrideTokenRef;
  readonly fontSize?: OverrideLength;
}
export interface OverrideIconStyle {
  readonly color?: OverrideColor;
}
export interface OverrideTrackStyle {
  readonly backgroundColor?: OverrideColor;
}

/**
 * One rule: applies when every `when` member equals the component's selection (`variant`, `size`, `status`, `type`, …;
 * a state as 'true'/'false': `selected`, `pressed`, `disabled`, `inputGroup`). Rules apply in list order, later wins.
 */
export interface ComponentOverrideRule {
  readonly when: Readonly<Record<string, string>>;
  readonly root?: OverrideRootStyle;
  readonly text?: OverrideTextStyle;
  readonly icon?: OverrideIconStyle;
  readonly track?: OverrideTrackStyle;
  /** Token patch for the component's descendants, by token path ('color.textPrimary'): a CSS custom property they inherit. */
  readonly scope?: Readonly<Record<string, OverrideColor>>;
}

export type ThemeComponentOverrides = Readonly<
  Partial<Record<ComponentOverrideTarget, readonly ComponentOverrideRule[]>>
>;

export interface ComponentOverrideReportEntry {
  /** The upstream (kebab-case) target. */
  readonly target: string;
  /** The upstream rule key, with its pseudo selector when it has one. */
  readonly rule: string;
  readonly property: string;
}
export type UnsupportedOverrideKind = 'hover' | 'computed' | 'unmapped';
export interface ComponentOverrideReport {
  /**
   * Upstream declarations React Native cannot draw, with the reason and its kind (round T1): `hover` (a pointer-hover
   * rule), `computed` (a calc()/color-mix()/var() expression), `unmapped` (no React Native target, part, property or
   * state for it).
   */
  readonly unsupported: readonly (ComponentOverrideReportEntry & {
    readonly value: string;
    readonly reason: string;
    readonly kind: UnsupportedOverrideKind;
  })[];
  /** Applied declarations whose upstream value is a literal colour, not a token. */
  readonly literals: readonly (ComponentOverrideReportEntry & {
    readonly value: ColorValue | OverrideModeValue;
  })[];
  /** `heading`/`text` declarations that restate what textStyle() already draws from the same token. */
  readonly equivalent: readonly (ComponentOverrideReportEntry & {
    readonly value: string;
  })[];
  /** Applied declarations converted approximately, with the note. */
  readonly approximations: readonly (ComponentOverrideReportEntry & {
    readonly value: string;
    readonly note: string;
  })[];
}
