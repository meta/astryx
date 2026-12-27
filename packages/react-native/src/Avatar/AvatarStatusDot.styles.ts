// Copyright (c) Meta Platforms, Inc. and affiliates.

// AvatarStatusDot styles (rn-library.md section 4; proposal B §2.2). Each variant pairs a colour with a shape (core
// AvatarStatusDot `variant`): success a filled dot, neutral a ring, error a dot with a minus bar. The dot diameter
// per avatar size is this library's reading of core's "scales proportionally" (core's CSS is not vendored); the
// avatar pixel sizes themselves are core's (Avatar.doc.mjs `size`).
import {createStyles} from '../styles/createStyles';
import type {Astryx} from '../theme/useAstryx';
import {
  AVATAR_NAMED_SIZES,
  AVATAR_SIZES,
  type AvatarNamedSize,
  type AvatarSize,
} from './internal/context';

const NAMED_DOT: Readonly<Record<AvatarNamedSize, number>> = {
  xsm: 6,
  sm: 8,
  md: 10,
  lg: 12,
  xl: 24,
};
const NAMED_PX: Readonly<Record<AvatarNamedSize, number>> = {
  xsm: 20,
  sm: 24,
  md: 36,
  lg: 48,
  xl: 128,
};
/** A pixel size takes the dot of the named size nearest it (a tie goes to the smaller). */
function nearestNamed(px: number): AvatarNamedSize {
  return AVATAR_NAMED_SIZES.reduce(
    (best, name) =>
      Math.abs(NAMED_PX[name] - px) < Math.abs(NAMED_PX[best] - px)
        ? name
        : best,
    AVATAR_NAMED_SIZES[0]!,
  );
}
/** Dot diameter (dp) for each avatar size: about a quarter of the avatar, never under 6 dp; pixel sizes by nearest name. */
export const STATUS_DOT_DIAMETER: Readonly<Record<AvatarSize, number>> =
  Object.fromEntries(
    AVATAR_SIZES.map(size => [
      size,
      NAMED_DOT[typeof size === 'number' ? nearestNamed(size) : size],
    ]),
  ) as Record<AvatarSize, number>;

const dot = (a: Astryx, size: AvatarSize) => {
  const d = STATUS_DOT_DIAMETER[size];
  return {width: d, height: d, borderRadius: a.tokens.radius.full};
};
const bar = (size: AvatarSize) => {
  const d = STATUS_DOT_DIAMETER[size];
  return {width: Math.round(d * 0.5), height: Math.max(1, Math.round(d / 5))};
};

export const useAvatarStatusDotStyles = createStyles(a => {
  const c = a.tokens.color;
  // The separating ring is core's `backgroundSurface` (AvatarStatusDot `styles.dot`), so a dot reads against both the photo and the page.
  const ring = a.tokens.size.borderWidth * 2;
  return {
    root: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: ring,
      borderColor: c.backgroundSurface,
      boxSizing: 'content-box',
    },
    size: Object.fromEntries(
      AVATAR_SIZES.map(size => [size, dot(a, size)]),
    ) as Record<AvatarSize, ReturnType<typeof dot>>,
    variant: {
      success: {backgroundColor: c.success},
      neutral: {backgroundColor: c.backgroundSurface},
      error: {backgroundColor: c.error},
    },
    /** The neutral ring: an inner stroke in core's neutral glyph colour (`styles.neutral` color: `textSecondary`). */
    neutralRing: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      borderRadius: a.tokens.radius.full,
      borderWidth: ring,
      borderColor: c.textSecondary,
    },
    bar: Object.fromEntries(
      AVATAR_SIZES.map(size => [size, bar(size)]),
    ) as Record<AvatarSize, ReturnType<typeof bar>>,
    barColor: {backgroundColor: c.onError, borderRadius: a.tokens.radius.full},
  };
});
