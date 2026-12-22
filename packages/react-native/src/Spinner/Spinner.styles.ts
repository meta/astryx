// Copyright (c) Meta Platforms, Inc. and affiliates.

// Spinner styles (rn-library.md section 4; proposal B §2.2). Ring metrics are the core contract's
// (Spinner.doc.mjs theming: diameter 10/14/18/28 px, stroke 2/3/3/4 px, arc 0.375 of the ring), declared once
// here; colours per shade follow the same doc (default: accent on track, subtle: textSecondary on track,
// onMedia: onDark on onDark at 30 %, inherit: the owner colour on itself at 30 %).
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import type {ColorValue} from '../theme/generated/Tokens';
import type {Astryx} from '../theme/useAstryx';
import type {SpinnerCoreProps} from './Spinner.contract';

type SpinnerSize = NonNullable<SpinnerCoreProps['size']>;
export const SPINNER_RING: Readonly<
  Record<SpinnerSize, {diameter: number; stroke: number}>
> = {
  sm: {diameter: 10, stroke: 2},
  md: {diameter: 14, stroke: 3},
  lg: {diameter: 18, stroke: 3},
  xl: {diameter: 28, stroke: 4},
};

/** The track alpha core gives the onMedia and inherit shades so the ring reads on any backdrop. */
const FADED_TRACK_ALPHA = 0.3;

/** `#rrggbbaa` with its alpha replaced. */
export function withAlpha(color: ColorValue, alpha: number): ColorValue {
  const byte = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${color.slice(0, 7)}${byte}` as ColorValue;
}

/** Arc and track for `shade="inherit"`: the owner's colour, its track faded as core fades it. */
export function inheritedRing(color: ColorValue): {
  arc: {borderTopColor: ColorValue};
  track: {borderColor: ColorValue};
} {
  return {
    arc: {borderTopColor: color},
    track: {borderColor: withAlpha(color, FADED_TRACK_ALPHA)},
  };
}

/** One full turn. Core's own rotation timing is not part of its contract; the theme's slow duration is used. */
export function spinnerTurnMs(a: Astryx): number {
  return a.tokens.motion.slow;
}

const frame = (size: SpinnerSize) => ({
  width: SPINNER_RING[size].diameter,
  height: SPINNER_RING[size].diameter,
});
const stroke = (size: SpinnerSize) => ({
  borderRadius: SPINNER_RING[size].diameter / 2,
  borderWidth: SPINNER_RING[size].stroke,
});

export const useSpinnerStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    // Core Spinner `styles.wrapper`: the ring and its label `space.s2` apart.
    root: {alignItems: 'center', gap: a.tokens.space.s2},
    frame: {sm: frame('sm'), md: frame('md'), lg: frame('lg'), xl: frame('xl')},
    stroke: {
      sm: stroke('sm'),
      md: stroke('md'),
      lg: stroke('lg'),
      xl: stroke('xl'),
    },
    // The arc is two quarter borders, the second turned 45°, so together they cover 135° (0.375 of the ring).
    layer: {
      position: 'absolute',
      top: 0,
      start: 0,
      end: 0,
      bottom: 0,
      borderColor: 'transparent',
    },
    secondQuarter: {transform: [{rotate: '45deg'}]},
    arc: {
      default: {borderTopColor: c.accent},
      subtle: {borderTopColor: c.textSecondary},
      onMedia: {borderTopColor: c.onDark},
    },
    track: {
      default: {borderColor: c.track},
      subtle: {borderColor: c.track},
      onMedia: {borderColor: withAlpha(c.onDark, FADED_TRACK_ALPHA)},
    },
    label: {...textStyle(a, 'supporting'), color: c.textSecondary},
    /** The onMedia shade's label: the on-dark ink, like its ring (secondary grey was unreadable on media). */
    labelOnMedia: {color: c.onDark},
    // The examples' dark backdrop for shade="onMedia" (Spinner/internal/ExampleBackdrop.tsx): the on-light ink, dark in
    // both modes (the inverted background turned white in dark mode and hid the white ring).
    exampleBackdrop: {
      backgroundColor: c.onLight,
      padding: a.tokens.space.s4,
      borderRadius: a.tokens.radius.container,
      alignItems: 'center',
    },
  };
});
