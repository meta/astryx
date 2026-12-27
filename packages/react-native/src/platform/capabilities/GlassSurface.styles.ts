// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * GlassSurface styles (nav chrome): the chrome glass's tint and its solid forms, after the
 * reference SwiftUI app's glass modifier (its `UI/Style/Theme.swift` GlassModifier):
 *   glass                   `glassEffect(.regular.tint(backgroundSurface @ 0.6).interactive())`: the tint keeps the
 *                           scheme's lightness over contrasting content (ink labels stay legible over a white picture in dark)
 *   glass below iOS 26      the platform's GlassView draws a blur material (`intensity`) with its hairline
 *   Increase Contrast       a solid `backgroundSurface` with a 1 pt `textSecondary` edge
 *   Reduce Transparency     a solid `backgroundSurface` with a 1 pt `borderEmphasized` edge
 *   opaque by choice        (the surface's `material="opaque"`; chrome asks for the material whatever the provider's
 *                           default) `backgroundSurface` with the hairline `a.border()`
 *   translucent             (no glass here) the fill at a lower alpha with the hairline: the reference app's below-26
 *                           `.ultraThinMaterial` + hairline
 *   Show Borders            (iOS 26.1+; Button Shapes before) an interactive drawn surface (a button's glass) keeps the
 *                           outline the system draws on glass controls under that setting: ~0.5 pt (1.5 px at 3x),
 *                           near-black in light (#0c0c0c over #fafafa: black ~0.95) and near-white in dark (#e9e9e9
 *                           over #262626: white ~0.9). Measured on the iOS 26.2 Simulator on the platform's glass view
 *                           (the BarButtonGroup capsule and the tab bar) and on system bar buttons, which the system
 *                           outlines itself
 */
import type {ColorValue, ViewStyle} from 'react-native';
import {createStyles} from '../../styles/createStyles';
import type {Astryx} from '../../theme/useAstryx';
import {translucentFill} from './MaterialSurface.styles';

/** Show Borders' outline on drawn glass: the system's outline on glass (see the file comment). */
export const SHOW_BORDERS_EDGE_WIDTH = 0.5;
export const SHOW_BORDERS_EDGE = {
  light: 'rgba(0, 0, 0, 0.95)',
  dark: 'rgba(255, 255, 255, 0.9)',
} as const;

/** The chrome glass tint's alpha over `backgroundSurface` (the reference app's `surfaceTint`). */
export const CHROME_GLASS_TINT_ALPHA = 0.6;

/** The chrome glass tint: `backgroundSurface` at 0.6 (a platform colour handle stays as it is). */
export function chromeGlassTint(a: Pick<Astryx, 'tokens'>): ColorValue {
  return translucentFill(
    a.tokens.color.backgroundSurface,
    CHROME_GLASS_TINT_ALPHA,
  );
}

export const useGlassSurfaceStyles = createStyles(a => {
  const c = a.tokens.color;
  const width = a.tokens.size.borderWidth;
  return {
    /** Increase Contrast: the reference's strong edge. */
    contrastEdge: {
      borderWidth: width,
      borderColor: c.textSecondary,
    } satisfies ViewStyle,
    /** Reduce Transparency: the reference's edge. */
    transparencyEdge: {
      borderWidth: width,
      borderColor: c.borderEmphasized,
    } satisfies ViewStyle,
    /** Show Borders: a drawn button's visible edge. */
    bordersEdge: {
      borderWidth: SHOW_BORDERS_EDGE_WIDTH,
      borderColor: SHOW_BORDERS_EDGE[a.mode],
    } satisfies ViewStyle,
    /** Opaque by choice and translucent: the hairline. */
    hairlineEdge: {
      borderWidth: width,
      borderColor: a.border(),
    } satisfies ViewStyle,
  };
});
