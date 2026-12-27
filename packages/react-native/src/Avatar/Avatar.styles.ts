// Copyright (c) Meta Platforms, Inc. and affiliates.

// Avatar styles (rn-library.md section 4; proposal B §2.2). Sizes are core's named sizes (Avatar.doc.mjs `size`:
// xsm 20, sm 24, md 36, lg 48, xl 128 px); they are image frames, not text metrics, so they do not grow with the
// text-size setting. Shapes: circle → `radius.full`, rounded → `radius.element`, square → `radius.none`.
// Fallback (initials or silhouette; round-5 review: bare initials on a muted stage and on dark panels): the theme's
// gray pairing — `color.backgroundGray` fill, `textGray` initials, `iconGray` silhouette — inside a ring of the theme
// border width in `color.borderEmphasized`, so the circle reads on muted, body and card surfaces in light and dark
// (Y2K dark's gray is light, so its pairing text is dark). A photo draws no ring.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import type {ColorTokens} from '../theme/generated/Tokens';
import type {Astryx} from '../theme/useAstryx';
import {STATUS_DOT_DIAMETER} from './AvatarStatusDot.styles';
import {
  AVATAR_SIZES,
  type AvatarNamedSize,
  type AvatarShape,
  type AvatarSize,
} from './internal/context';

/** Core Avatar `BORDER_WIDTH` (2 px, a literal, not a token): the ring a grouped avatar draws in `backgroundSurface`. */
export const AVATAR_GROUP_RING_DP = 2;

const NAMED_DP: Readonly<Record<AvatarNamedSize, number>> = {
  xsm: 20,
  sm: 24,
  md: 36,
  lg: 48,
  xl: 128,
};
/** Every size in dp: core's named sizes, and core's pixel sizes as themselves. */
export const AVATAR_SIZE_DP: Readonly<Record<AvatarSize, number>> =
  Object.fromEntries(
    AVATAR_SIZES.map(size => [
      size,
      typeof size === 'number' ? size : NAMED_DP[size],
    ]),
  ) as Record<AvatarSize, number>;
const SIZES = AVATAR_SIZES;

/** How far each avatar in a group slides under the previous one: a quarter of its size (core sets it at runtime). */
export function groupOverlap(size: AvatarSize): number {
  return Math.round(AVATAR_SIZE_DP[size] / 4);
}

function radiusFor(a: Astryx, shape: AvatarShape): number {
  return shape === 'circle'
    ? a.tokens.radius.full
    : shape === 'rounded'
      ? a.tokens.radius.element
      : a.tokens.radius.none;
}

/** Where the status dot sits: 4 o'clock on a circle, the bottom trailing corner otherwise (logical `end`). */
function dotPlacement(
  size: AvatarSize,
  shape: AvatarShape,
  ring: number,
): ViewStyle {
  const r = AVATAR_SIZE_DP[size] / 2;
  const half = STATUS_DOT_DIAMETER[size] / 2 + ring;
  if (shape !== 'circle') {
    return {position: 'absolute', end: -half / 2, bottom: -half / 2};
  }
  // Centre of the dot on the circle at 30° below the trailing horizontal.
  const fromEnd = r - r * Math.cos(Math.PI / 6) - half;
  const fromBottom = r - r * Math.sin(Math.PI / 6) - half;
  return {
    position: 'absolute',
    end: Math.round(fromEnd),
    bottom: Math.round(fromBottom),
  };
}

function bySize<T>(make: (size: AvatarSize) => T): Record<AvatarSize, T> {
  return Object.fromEntries(SIZES.map(size => [size, make(size)])) as Record<
    AvatarSize,
    T
  >;
}

export const useAvatarStyles = createStyles(a => {
  const c = a.tokens.color;
  const ring = AVATAR_GROUP_RING_DP;
  const label = textStyle(a, 'label');
  // Core fallback: `font-weight: var(--font-weight-medium)` over the size-ratio font size.
  const medium = a.fonts.resolve(
    a.tokens.font.family.body,
    a.tokens.font.weight.medium,
  );
  return {
    root: {alignItems: 'center', justifyContent: 'center', flexShrink: 0},
    frame: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.backgroundGray,
    },
    /** The fallback's ring (initials or silhouette, no photo): inside the frame, so the avatar keeps its size. */
    fallbackRing: {
      borderWidth: a.tokens.size.borderWidth,
      borderColor: c.borderEmphasized,
    },
    /** The press-feedback layer: the frame's shape, painting nothing of its own. */
    overlayHost: {backgroundColor: 'transparent'},
    image: {width: '100%', height: '100%'},
    /** LIBRARY ADDITION `color`: the theme's palette pairings for the fallback (fill, initials, silhouette). */
    palette: paletteStyles(a),
    size: bySize<ViewStyle>(size => ({
      width: AVATAR_SIZE_DP[size],
      height: AVATAR_SIZE_DP[size],
    })),
    radius: {
      circle: {borderRadius: radiusFor(a, 'circle')},
      rounded: {borderRadius: radiusFor(a, 'rounded')},
      square: {borderRadius: radiusFor(a, 'square')},
    },
    /** Initials: 40 % of the frame (core's size ratio); drawn at that share at every text size (`initialsAtTextSize`). */
    initials: bySize<TextStyle>(size => {
      const fontSize = Math.round(AVATAR_SIZE_DP[size] * 0.4);
      return {
        ...label,
        ...medium,
        fontSize,
        lineHeight: Math.round(fontSize * 1.25),
        color: c.textGray,
        textAlign: 'center',
      };
    }),
    /** The default silhouette (no person glyph in the built-in icon set): a head and shoulders in the gray pairing's icon colour. */
    silhouetteHead: bySize<ViewStyle>(size => {
      const d = Math.round(AVATAR_SIZE_DP[size] * 0.38);
      return {
        width: d,
        height: d,
        borderRadius: a.tokens.radius.full,
        backgroundColor: c.iconGray,
        marginTop: Math.round(AVATAR_SIZE_DP[size] * 0.18),
      };
    }),
    silhouetteBody: bySize<ViewStyle>(size => {
      const w = Math.round(AVATAR_SIZE_DP[size] * 0.72);
      return {
        width: w,
        height: w,
        borderRadius: a.tokens.radius.full,
        backgroundColor: c.iconGray,
        marginTop: Math.round(AVATAR_SIZE_DP[size] * 0.06),
      };
    }),
    silhouette: {
      flex: 1,
      alignSelf: 'stretch',
      alignItems: 'center',
      overflow: 'hidden',
    },
    status: {
      circle: bySize(size => dotPlacement(size, 'circle', ring)),
      rounded: bySize(size => dotPlacement(size, 'rounded', ring)),
      square: bySize(size => dotPlacement(size, 'square', ring)),
    },
    /**
     * In a group: slide under the previous avatar and draw core's ring (`groupStyles.ring`): a 2 px content-box border
     * and fill of `backgroundSurface`, so the avatar grows by the ring as on the web.
     */
    grouped: bySize<ViewStyle>(size => ({
      marginStart: -groupOverlap(size),
      borderWidth: ring,
      borderColor: c.backgroundSurface,
      backgroundColor: c.backgroundSurface,
      boxSizing: 'content-box',
    })),
    /**
     * Initials of a grouped avatar that has a neighbour after it (round-2 review: the next avatar and its ring covered
     * the trailing letter). The frame gives up the covered strip at its end edge (the overlap less its own ring, which the
     * next avatar covers first), so the initials centre in the part that stays visible; the front one keeps them centred.
     */
    coveredInitials: bySize<ViewStyle>(size => ({
      paddingEnd: groupOverlap(size) - ring,
    })),
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});

type AvatarPalette =
  | 'blue'
  | 'cyan'
  | 'green'
  | 'orange'
  | 'pink'
  | 'purple'
  | 'red'
  | 'teal'
  | 'yellow';
const PALETTE: readonly AvatarPalette[] = [
  'blue',
  'cyan',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
];
/** Typed token keys per palette colour: a theme missing one is a compile error, not an undefined fill. */
const PALETTE_TOKENS = {
  blue: ['backgroundBlue', 'textBlue', 'iconBlue'],
  cyan: ['backgroundCyan', 'textCyan', 'iconCyan'],
  green: ['backgroundGreen', 'textGreen', 'iconGreen'],
  orange: ['backgroundOrange', 'textOrange', 'iconOrange'],
  pink: ['backgroundPink', 'textPink', 'iconPink'],
  purple: ['backgroundPurple', 'textPurple', 'iconPurple'],
  red: ['backgroundRed', 'textRed', 'iconRed'],
  teal: ['backgroundTeal', 'textTeal', 'iconTeal'],
  yellow: ['backgroundYellow', 'textYellow', 'iconYellow'],
} as const satisfies Record<
  AvatarPalette,
  readonly [keyof ColorTokens, keyof ColorTokens, keyof ColorTokens]
>;

function paletteStyles(
  a: Astryx,
): Record<AvatarPalette, {fill: ViewStyle; text: TextStyle; icon: ViewStyle}> {
  const c = a.tokens.color;
  return Object.fromEntries(
    PALETTE.map(name => {
      const [fill, text, icon] = PALETTE_TOKENS[name];
      return [
        name,
        {
          fill: {backgroundColor: c[fill]},
          text: {color: c[text]},
          icon: {backgroundColor: c[icon]},
        },
      ];
    }),
  ) as Record<
    AvatarPalette,
    {fill: ViewStyle; text: TextStyle; icon: ViewStyle}
  >;
}
