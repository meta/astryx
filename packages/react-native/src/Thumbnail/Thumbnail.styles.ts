// Copyright (c) Meta Platforms, Inc. and affiliates.

// Thumbnail styles (rn-library.md section 4; proposal B §2.2). The frame is core's 64 px square (Thumbnail `styles.root`
// width 64, aspect ratio 1) in `radius.element` on `color.neutral`, edged by a `border` hairline (core: an inset 1 px
// `color.border` shadow over the image); the remove button is core's 20 px circle on a fixed `color.overlay`
// scrim with an `color.onDark` glyph (Thumbnail.doc.mjs anatomy), padded to the touch floor by hitSlop.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import type {Astryx} from '../theme/useAstryx';

/** Core Thumbnail `styles.root` width (64 px, a literal) with `aspectRatio: 1`. */
export const THUMBNAIL_SIZE_DP = 64;
export const REMOVE_BUTTON_DP = 20;
/** Skeleton pulse: one cycle per `motion.slow`, between full strength and this share of it. */
export const SKELETON_PULSE_LOW = 0.55;
export const skeletonPulseDuration = (a: Astryx): number =>
  a.tokens.motion.slow;

export const useThumbnailStyles = createStyles(a => {
  const c = a.tokens.color;
  const fill = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
  } as const;
  return {
    root: {width: THUMBNAIL_SIZE_DP, height: THUMBNAIL_SIZE_DP, flexShrink: 0},
    surface: {
      ...fill,
      borderRadius: a.tokens.radius.element,
      overflow: 'hidden',
      backgroundColor: c.neutral,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
    image: {width: '100%', height: '100%'},
    skeleton: {...fill, backgroundColor: c.skeleton},
    uploadOverlay: {
      ...fill,
      backgroundColor: c.overlay,
      alignItems: 'center',
      justifyContent: 'center',
    },
    /**
     * The spinner's own box, centred on both axes by the overlay at any frame size (round-7 review: Spinner's root hugs
     * with `alignSelf: 'flex-start'` outside a library stack, so placed straight in the overlay the ring sat on the frame's start edge). It sets no
     * alignSelf of its own and no size: it is as large as the ring at any Spinner size.
     */
    spinnerBox: {alignItems: 'center', justifyContent: 'center'},
    /** File tile (a `fileName` with no image): the file glyph over the name's extension, filling the frame. */
    fileTile: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      gap: a.tokens.space.s0_5,
    },
    fileExtension: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      maxWidth: '100%',
      paddingHorizontal: a.tokens.space.s1,
    },
    /** Placeholder (no image glyph in the built-in set): a framed picture with a sun, in the secondary icon colour. */
    placeholderFrame: {
      width: a.tokens.space.s6,
      height: a.tokens.space.s5,
      borderRadius: a.tokens.radius.none,
      borderWidth: a.tokens.size.borderWidth * 2,
      borderColor: c.iconSecondary,
      alignItems: 'flex-end',
      padding: a.tokens.space.s0_5,
    },
    placeholderSun: {
      width: a.tokens.space.s1_5,
      height: a.tokens.space.s1_5,
      borderRadius: a.tokens.radius.full,
      backgroundColor: c.iconSecondary,
    },
    remove: {
      position: 'absolute',
      top: a.tokens.space.s0_5,
      end: a.tokens.space.s0_5,
      width: REMOVE_BUTTON_DP,
      height: REMOVE_BUTTON_DP,
      borderRadius: a.tokens.radius.full,
      backgroundColor: c.overlay,
      alignItems: 'center',
      justifyContent: 'center',
    },
    removeGlyph: {color: c.onDark},
    removeGlyphDisabled: {color: c.iconDisabled},
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});
