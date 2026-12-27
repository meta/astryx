// Copyright (c) Meta Platforms, Inc. and affiliates.

// StatusDot styles (rn-library.md section 4; proposal B §2.2). The only StatusDot file with visual values.
// Core StatusDot `styles.base`: an 8 dp circle (DOT_SIZE, core's literal, `borderRadius: 50%`, drawn as half the side), grown with the text
// size here because the dot sits beside a label. With an icon the library draws a 16 dp (`space.s4`) dot: core draws
// the icon into the same 8 px field, but the smallest Icon size is `xsm` (12 dp). Fills are the variant's semantic
// colour (`neutral`: `iconSecondary`), the icon ink its on-colour (`neutral`: `backgroundSurface`).
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {indicatorFill, indicatorInkFor} from '../theme/contrast';
import type {ColorValue} from '../theme/generated/Tokens';
import type {StatusDotCoreProps} from './StatusDot.contract';

export type StatusDotVariant = StatusDotCoreProps['variant'];

/** The dot's side in dp: core StatusDot `DOT_SIZE` (8, a literal, not a token). */
export const DOT_SIZE = 8;
/**
 * Core StatusDot's `borderRadius: '50%'`, as half the dot's side in dp: a percentage radius is not drawn everywhere the
 * dot is (the dot grows with the text size, and at a large size it drew as a square), while half the side is a circle
 * on every renderer.
 */
export function circleRadius(side: number): number {
  return side / 2;
}
/** One pulse: the halo grows to this multiple of the dot and fades out (core: an attention pulse). */
export const PULSE_SCALE = 2.4;
/** The halo's starting opacity (an animation value, not a disabled treatment). */
export const PULSE_START_OPACITY = 0.6;
/** One pulse lasts two of the theme's slow durations. */
export const PULSE_TURNS_OF_SLOW = 2;

export const useStatusDotStyles = createStyles(a => {
  const c = a.tokens.color;
  const dot = a.scaled(DOT_SIZE);
  const withIcon = a.scaled(a.tokens.space.s4);
  const paint: Record<StatusDotVariant, {fill: ColorValue; ink: ColorValue}> = {
    success: {fill: c.success, ink: c.onSuccess},
    warning: {fill: c.warning, ink: c.onWarning},
    error: {fill: c.error, ink: c.onError},
    accent: {fill: c.accent, ink: c.onAccent},
    neutral: {fill: c.iconSecondary, ink: c.backgroundSurface},
  };
  return {
    // No alignSelf: the owner's cross-axis alignment places the dot (an HStack `vAlign="start"` puts it on a row's first line).
    root: {alignItems: 'center', justifyContent: 'center', flexShrink: 0},
    size: {
      plain: {width: dot, height: dot},
      withIcon: {width: withIcon, height: withIcon},
    } satisfies Record<string, ViewStyle>,
    dot: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    /** The circle for each size (`circleRadius`), on the dot and its pulse halo. */
    round: {
      plain: {borderRadius: circleRadius(dot)},
      withIcon: {borderRadius: circleRadius(withIcon)},
    } satisfies Record<string, ViewStyle>,
    /**
     * The dot's fill (plain or with an icon): the variant's colour where it reaches 3:1 over the page and the surface (SC 1.4.11, a non-text
     * indicator), else the same hue at a lightness that does (theme/contrast `indicatorFill`: light themes'
     * amber warning was about 1.3–1.8:1 on white). An icon's ink is re-chosen against it (`dotInk`).
     */
    dotFill: Object.fromEntries(
      Object.entries(paint).map(([name, value]) => [
        name,
        {backgroundColor: indicatorFill(a, value.fill)},
      ]),
    ) as Record<StatusDotVariant, ViewStyle>,
    /** An icon's ink on `dotFill`: the on-colour where it reaches 3:1 there, else the theme's dark or light end, whichever reads (`indicatorInkFor`). */
    dotInk: Object.fromEntries(
      Object.entries(paint).map(([name, value]) => [
        name,
        {
          color: indicatorInkFor(
            a.tokens.color,
            indicatorFill(a, value.fill),
            value.ink,
          ),
        },
      ]),
    ) as Record<StatusDotVariant, {color: ColorValue}>,
  };
});
