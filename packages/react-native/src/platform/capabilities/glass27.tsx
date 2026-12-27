// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn glass's iOS 27 look: the self-painted `translucent` paints (`MaterialBackdrop`, and `GlassSurface` through
 * it) drawn as the library's glass reads on iOS 27, wherever no platform glass draws. The platform's glass view and
 * material view are the system's own and need nothing. Fitted from Simulator frames (iOS 27.0, 3x): the BarButtonGroup
 * capsule drawn by the platform's glass view (real UIGlassEffect with the chrome tint) against the same capsule drawn
 * by the fallback (platform off), on the catalog's example card (light #ffffff, dark #262626):
 *   - the darkened edge is on the curved ends only: 2 px at 3x mid-height, light #edecec over #ffffff (black ~0.08),
 *     dark #171717 → #070707 over #262626 (black ~0.6), fading out through the curve. Drawn as left and right borders
 *     on the rounded layer (React Native tapers non-uniform widths through the corners);
 *   - along the straight top and bottom the outermost pixels are the specular rim, not an edge: dark #565656, #454545,
 *     #383838 over the fill (white ~0.25 for 1/3 pt, then ~0.12 for 2/3 pt). Light: invisible over white; the light
 *     values are PROVISIONAL, read from a system glass bar button over the grey page (#ffffff, #ffffff, #fdfdfd, #f9f9f9
 *     over a #f8f8f8 fill: white ~0.9 for 1/3 pt, then ~0.85 for 2/3 pt);
 *   - the fill is left as the fallback draws it (an accepted gap in dark): the capsule's native fill is #1c1c1c over
 *     the #262626 card where the fallback draws #262626 (native/drawn 0.74), but the tab bar's native fill is 51–53
 *     where the fallback draws 54–56 (0.95). Native tinted glass does not darken its backdrop by a constant, so one
 *     dark scrim would fix the capsule and make the bar 12 levels too dark. A backdrop-dependent model needs more
 *     reference frames (the capsule over different backdrops).
 * Below iOS 27, on Android, the web and in Jest nothing changes. The transparency slider (iOS 27) has no public read
 * API (iOS 27.1 SDK): these values are its default position; only real material follows the slider.
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';

/** Whether the drawn fallbacks take the iOS 27 look: iOS 27 or later. */
export function isIOS27DrawnGlass(
  os: string = Platform.OS,
  version: string | number = Platform.Version,
): boolean {
  return os === 'ios' && Number.parseInt(String(version), 10) >= 27;
}

/** The iOS 27 drawn-glass values (see the file comment), per appearance. */
export const IOS27_DRAWN_GLASS = {
  /** The curved ends' edge width (pt): 2 px at 3x. */
  edgeWidth: 2 / 3,
  edge: {light: 'rgba(0, 0, 0, 0.08)', dark: 'rgba(0, 0, 0, 0.6)'},
  /** The specular rim at the outer top and bottom: an outer 1/3 pt band, then a 2/3 pt band. */
  specularOuterWidth: 1 / 3,
  specularInnerWidth: 2 / 3,
  specularOuter: {
    light: 'rgba(255, 255, 255, 0.9)',
    dark: 'rgba(255, 255, 255, 0.25)',
  },
  specularInner: {
    light: 'rgba(255, 255, 255, 0.85)',
    dark: 'rgba(255, 255, 255, 0.12)',
  },
} as const;

export interface DrawnGlass27Props {
  readonly mode: 'light' | 'dark';
  readonly backgroundColor: ColorValue;
  readonly cornerRadius?: number;
  /**
   * Draws the curved ends' edge and the specular rim; false where Show Borders' outline draws instead (the system drops
   * the glass's rim when it outlines it).
   */
  readonly hasEdge: boolean;
  readonly testID?: string;
}

/** The iOS 27 drawn glass layer (absolutely filled; see the file comment). */
export function DrawnGlass27({
  mode,
  backgroundColor,
  cornerRadius,
  hasEdge,
  testID,
}: DrawnGlass27Props): React.JSX.Element {
  const g = IOS27_DRAWN_GLASS;
  const corners =
    cornerRadius !== undefined ? {borderRadius: cornerRadius} : null;
  const band = (
    edge: 'top' | 'bottom',
    offset: number,
    height: number,
    color: string,
  ) => (
    <View
      key={`${edge}-${offset}`}
      style={[styles.band, {[edge]: offset, height, backgroundColor: color}]}
    />
  );
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      {...(testID !== undefined ? {testID} : null)}
      style={[
        StyleSheet.absoluteFill,
        corners,
        {backgroundColor, overflow: 'hidden'},
        hasEdge
          ? {
              borderLeftWidth: g.edgeWidth,
              borderRightWidth: g.edgeWidth,
              borderColor: g.edge[mode],
            }
          : null,
      ]}>
      {hasEdge ? (
        <>
          {band('top', 0, g.specularOuterWidth, g.specularOuter[mode])}
          {band(
            'top',
            g.specularOuterWidth,
            g.specularInnerWidth,
            g.specularInner[mode],
          )}
          {band('bottom', 0, g.specularOuterWidth, g.specularOuter[mode])}
          {band(
            'bottom',
            g.specularOuterWidth,
            g.specularInnerWidth,
            g.specularInner[mode],
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  band: {position: 'absolute', left: 0, right: 0},
});
