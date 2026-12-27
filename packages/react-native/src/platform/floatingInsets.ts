// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/floatingInsets.ts
 * @input The safe-area insets (`useInsets`) and the theme's space tokens
 * @output `useFloatingInsets()`: where a floating control sits — `bar` (from a side edge, under the status bar) and
 *   `corner(side)` (from the bottom corner, concentric with the display's rounded corner)
 * @position Library addition (Showcase icon-button audit). Glass IconButtons (`surface="glass"`) placed by an
 *   app over content: a feed's top bar, a photo viewer's close and toolbar, a camera's controls.
 *
 * Measured on the iOS 27 simulator (iPhone 17 Pro, docs: the Showcase icon-button references): bar buttons are 44 pt
 * glass circles 16 pt from the side edges; bottom floating controls are 48 pt glass circles 28 pt from the side and
 * bottom edges, and a 62 pt tab bar sits 20 pt in — each centred on the display corner's centre, so the corner behaves as a
 * ~52 pt radius (28 + 24, 20 + 31). No public API exposes that radius (UIKit keeps `_displayCornerRadius` private), so
 * it is a measured constant, used only where the screen has rounded corners: a device with a home indicator (a bottom
 * safe-area inset). Elsewhere `corner()` falls back to the bar inset. The proposed `AstryxDisplay` module (inspector
 * overlay proposal, item 5) is the future source of this radius; until then this constant is the one place it lives.
 *
 * `concentricInset()` is the one concentric formula: the display corner here, a sheet's corner for the sheet's Close
 * (`BottomSheet/internal/closeButton.tsx`, which keeps its own sheet-corner constants: a sheet's corner is not the
 * display's).
 */
import {Platform} from 'react-native';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {MIN_TOUCH_TARGET} from './constants';
import {useInsets} from './insets';

/** The display corner radius a bottom-corner control is concentric with (iPhone 17 Pro, measured; see the file comment). */
export const DISPLAY_CORNER_RADIUS_DP = 52;

/** A bottom or over-media floating control's side (Photos' viewer toolbar, iOS 27: 48 pt); IconButton glass `xl`. */
export const FLOATING_CONTROL_DP = 48;

/**
 * The inset that keeps a circle of `size` concentric with a rounded corner of `cornerRadius`: the corner's radius less
 * the circle's (both centred on the corner's centre), rounded to a whole point and never below `floor`.
 */
export function concentricInset(
  cornerRadius: number,
  floor: number,
  size: number = MIN_TOUCH_TARGET,
): number {
  return Math.max(floor, Math.round(cornerRadius - size / 2));
}

/** A floating control's inset from a side edge in a top bar (iOS: 16 pt, `space.s4`); `useFloatingInsets().bar`. */
export function floatingBarInset(a: Pick<Astryx, 'tokens'>): number {
  return a.tokens.space.s4;
}

export interface FloatingInsets {
  /** From a side edge for a control in a top bar (iOS: 16 pt), and the least inset anywhere. */
  readonly bar: number;
  /** From the side and bottom edges for a control of `side` in a bottom corner: concentric with the display corner. */
  corner(side: number): number;
  /** Whether the display has rounded corners (`corner()` is concentric) or not (`corner()` is `bar`). */
  readonly hasRoundedCorners: boolean;
  /**
   * The sides of the two glass controls at the current text size, as IconButton `surface="glass"` draws them: a bar
   * button (the touch target, 44 pt on iOS) and a floating control (48 pt), each grown with the text. Pass these to
   * `corner()`/`bottom()` so a grown control stays concentric (and falls back to `bar` once it is too large to be).
   */
  readonly side: {readonly bar: number; readonly floating: number};
  /**
   * From the screen's bottom edge to a floating control of `side` in a bottom corner: concentric with the corner where it
   * is rounded (it sits in the home indicator's band, as the system's do), else above the bottom safe area by `bar`.
   */
  bottom(side: number): number;
}

export function useFloatingInsets(): FloatingInsets {
  const a = useAstryx();
  const insets = useInsets();
  const bar = floatingBarInset(a);
  // A home indicator (bottom safe-area inset) means a Face ID iPhone with rounded display corners; Android's corner radii
  // vary by device and are not reported to React Native, so it keeps the bar inset.
  const hasRoundedCorners = Platform.OS === 'ios' && insets.bottom > 0;
  // A glass circle's side: iOS keeps it at every text size (IconButton glass, as the system's glass buttons); Android
  // grows it with the text.
  const grown = (side: number) =>
    Platform.OS === 'ios' ? side : Math.max(side, a.scaled(side));
  const corner = (side: number) =>
    hasRoundedCorners
      ? concentricInset(DISPLAY_CORNER_RADIUS_DP, bar, side)
      : bar;
  return {
    bar,
    hasRoundedCorners,
    side: {bar: grown(MIN_TOUCH_TARGET), floating: grown(FLOATING_CONTROL_DP)},
    corner,
    bottom: (side: number) =>
      hasRoundedCorners ? corner(side) : insets.bottom + bar,
  };
}
