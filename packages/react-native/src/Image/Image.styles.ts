// Copyright (c) Meta Platforms, Inc. and affiliates.

// Image styles (rn-library.md section 4; proposal B §2.2). The frame clips to the chosen `radius.*` token. Loading:
// a `color.skeleton` fill in the frame. Fallback: a `color.backgroundMuted` frame with a picture glyph (a framed
// box and a sun, in `color.iconSecondary`; the built-in icon set has no image glyph), the glyph sized from `space.*`.
import type {ImageResizeMode, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {
  NativeImageFit,
  NativeImageViewProps,
} from '../../platform/src/images/ImageView';
import type {ImageCoreProps, ImagePosition} from './Image.contract';

export type ImageFit = NonNullable<ImageCoreProps['fit']>;
export type ImageRadius = NonNullable<ImageCoreProps['radius']>;
export type ImageCachePolicy = NonNullable<ImageCoreProps['cachePolicy']>;

/** CSS object-fit words → React Native resize modes (its Image has no scale-down: contain; none: center). */
export const RESIZE_MODE: Readonly<Record<ImageFit, ImageResizeMode>> = {
  cover: 'cover',
  contain: 'contain',
  fill: 'stretch',
  none: 'center',
  'scale-down': 'contain',
};

/** CSS object-fit words → the platform image view's. */
export const NATIVE_FIT: Readonly<Record<ImageFit, NativeImageFit>> = {
  cover: 'cover',
  contain: 'contain',
  fill: 'fill',
  none: 'none',
  'scale-down': 'scaleDown',
};

/** Cache policies → the platform image view's. */
export const CACHE_POLICY: Readonly<
  Record<ImageCachePolicy, NonNullable<NativeImageViewProps['cachePolicy']>>
> = {'memory-disk': 'memoryDisk', memory: 'memory', disk: 'disk', none: 'none'};

const POSITIONS: Readonly<
  Record<Exclude<ImagePosition, object>, readonly [number, number]>
> = {
  center: [0.5, 0.5],
  top: [0.5, 0],
  bottom: [0.5, 1],
  left: [0, 0.5],
  right: [1, 0.5],
  'top left': [0, 0],
  'top right': [1, 0],
  'bottom left': [0, 1],
  'bottom right': [1, 1],
};

/** A position as fractions 0–1 per axis (x 0 is the leading edge in the view's layout direction); anything else centres. */
export function positionFractions(
  position: ImagePosition,
): readonly [number, number] {
  if (typeof position === 'object' && position !== null) {
    const clamp = (value: number) =>
      Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5;
    return [clamp(position.x), clamp(position.y)];
  }
  return POSITIONS[position] ?? POSITIONS.center;
}

export const useImageStyles = createStyles(a => {
  const c = a.tokens.color;
  const r = a.tokens.radius;
  const layer = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
  } as const;
  return {
    root: {overflow: 'hidden', alignSelf: 'stretch'},
    fillParent: {width: '100%', height: '100%'},
    radius: {
      none: {borderRadius: r.none},
      inner: {borderRadius: r.inner},
      element: {borderRadius: r.element},
      container: {borderRadius: r.container},
      full: {borderRadius: r.full},
    } satisfies Record<ImageRadius, ViewStyle>,
    image: {width: '100%', height: '100%'},
    layer,
    placeholder: {...layer, backgroundColor: c.skeleton},
    fallback: {
      ...layer,
      backgroundColor: c.backgroundMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    glyphFrame: {
      width: a.tokens.space.s6,
      height: a.tokens.space.s5,
      borderWidth: a.tokens.size.borderWidth * 2,
      borderColor: c.iconSecondary,
      borderRadius: r.none,
      alignItems: 'flex-end',
      padding: a.tokens.space.s0_5,
    },
    glyphSun: {
      width: a.tokens.space.s1_5,
      height: a.tokens.space.s1_5,
      borderRadius: r.full,
      backgroundColor: c.iconSecondary,
    },
  };
});
