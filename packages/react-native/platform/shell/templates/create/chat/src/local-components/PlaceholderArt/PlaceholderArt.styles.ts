// Copyright (c) Meta Platforms, Inc. and affiliates.

// `color.background<Tone>` (slot 0, follows light/dark) and the `color.data<Ramp>1–4` ramp (slots 1–4; cyan reads
// the teal ramp, green the shamrock ramp, as the theme has no cyan or green data ramp). Gradients use React Native
// 0.88's `backgroundImage` linear-gradient (registered for views under that name and as
// `experimental_backgroundImage`; New Architecture), always over a solid `backgroundColor` of
// the start colour, so a renderer without gradients draws flat blocks. Shape geometry comes from the seed
// (internal/compose.ts) as percentages; the caption sits on the `color.overlay` scrim in `color.onDark` words.
import type {TextStyle, ViewStyle} from 'react-native';
import {linearGradientFill} from '../internal/gradient';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {Astryx, ColorValue} from '@astryxdesign/react-native';
import {textStyle} from '@astryxdesign/react-native';
import type {ArtShape, ArtTone, PaletteSlot} from './internal/compose';
import type {PlaceholderArtCoreProps} from './PlaceholderArt.contract';

type ArtRadius = NonNullable<PlaceholderArtCoreProps['radius']>;
export type ArtPalette = readonly [
  ColorValue,
  ColorValue,
  ColorValue,
  ColorValue,
  ColorValue,
];

export function artPalettes(a: Astryx): Readonly<Record<ArtTone, ArtPalette>> {
  const c = a.tokens.color;
  return {
    blue: [
      c.backgroundBlue,
      c.dataBlue1,
      c.dataBlue2,
      c.dataBlue3,
      c.dataBlue4,
    ],
    cyan: [
      c.backgroundCyan,
      c.dataTeal1,
      c.dataTeal2,
      c.dataTeal3,
      c.dataTeal4,
    ],
    green: [
      c.backgroundGreen,
      c.dataShamrock1,
      c.dataShamrock2,
      c.dataShamrock3,
      c.dataShamrock4,
    ],
    orange: [
      c.backgroundOrange,
      c.dataOrange1,
      c.dataOrange2,
      c.dataOrange3,
      c.dataOrange4,
    ],
    pink: [
      c.backgroundPink,
      c.dataPink1,
      c.dataPink2,
      c.dataPink3,
      c.dataPink4,
    ],
    purple: [
      c.backgroundPurple,
      c.dataPurple1,
      c.dataPurple2,
      c.dataPurple3,
      c.dataPurple4,
    ],
    red: [c.backgroundRed, c.dataRed1, c.dataRed2, c.dataRed3, c.dataRed4],
    teal: [
      c.backgroundTeal,
      c.dataTeal1,
      c.dataTeal2,
      c.dataTeal3,
      c.dataTeal4,
    ],
    yellow: [
      c.backgroundYellow,
      c.dataYellow1,
      c.dataYellow2,
      c.dataYellow3,
      c.dataYellow4,
    ],
  };
}

/** A solid start colour under a two-stop linear gradient (the library's gradient primitive, internal/gradient.ts). */
export function gradientFill(
  from: ColorValue,
  to: ColorValue,
  angle: number,
): ViewStyle {
  return linearGradientFill([from, to], angle);
}

/**
 * One seeded shape: absolute, placed in percentages of the frame; a circle is round at any frame size. Every shape names
 * its corner radius, a rectangle's `radius.none` included: a recycled list cell can redraw a circle as a rectangle in the
 * same view, and a radius that is only left out reaches Android as a null radius, which it logs on every such redraw.
 */
export function shapeStyle(
  shape: ArtShape,
  primary: ArtPalette,
  accent: ArtPalette,
  a: Astryx,
): ViewStyle {
  const palette = shape.palette === 'primary' ? primary : accent;
  const pick = (slot: PaletteSlot) => palette[slot];
  return {
    position: 'absolute',
    start: `${shape.start}%`,
    top: `${shape.top}%`,
    width: `${shape.size}%`,
    ...(shape.kind === 'circle'
      ? {aspectRatio: 1, borderRadius: a.tokens.radius.full}
      : {height: `${shape.height}%`, borderRadius: a.tokens.radius.none}),
    ...gradientFill(pick(shape.from), pick(shape.to), shape.angle),
  };
}

export const usePlaceholderArtStyles = createStyles(a => {
  const r = a.tokens.radius;
  return {
    root: {overflow: 'hidden', alignSelf: 'stretch'},
    fillParent: {width: '100%', height: '100%'},
    radius: {
      none: {borderRadius: r.none},
      inner: {borderRadius: r.inner},
      element: {borderRadius: r.element},
      container: {borderRadius: r.container},
      full: {borderRadius: r.full},
    } satisfies Record<ArtRadius, ViewStyle>,
    caption: {
      position: 'absolute',
      start: 0,
      end: 0,
      bottom: 0,
      backgroundColor: a.tokens.color.overlay,
      paddingHorizontal: a.tokens.space.s2,
      paddingVertical: a.tokens.space.s1,
    },
    captionWords: {
      ...textStyle(a, 'label'),
      color: a.tokens.color.onDark,
    } satisfies TextStyle,
    /** Doc-site examples only: named arts three to a row (a short row is centred, never an empty cell). */
    sample: {
      wrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: a.tokens.space.s2,
        width: a.tokens.space.s12 * 6 + a.tokens.space.s2 * 2,
      },
      cell: {width: a.tokens.space.s12 * 2, gap: a.tokens.space.s1},
    },
  };
});
