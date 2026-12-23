// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Lightbox styles. Backdrop: opaque, the theme's `color.onLight` (black), as a phone's photo viewer is. Core's
 * `::backdrop` is the translucent `color.overlay` with the page blurred 2px; React Native cannot blur, so the page read
 * through at full sharpness (titles and code legible behind the photo): upstream-gaps G63. Controls, counter and
 * caption read MediaTheme's on-dark colours.
 * Bars: `space.s2` padding and gap; the media area fills the rest, `space.s4` from the window's sides; the caption is
 * large text (core `caption`, drawn by Lightbox.tsx's Text) with `space.s2` above and `space.s3` inline padding. Zoom (images, `hasZoom`): up to 3× (iOS: ScrollView zoom;
 * Android: the native zoom pager, where a double tap zooms to 2×).
 */
import {createStyles} from '../styles/createStyles';

export const LIGHTBOX_MAX_ZOOM = 3;
/** Android: a double tap at 1× zooms to this (iOS's ScrollView zoom has no double tap). */
export const LIGHTBOX_DOUBLE_TAP_ZOOM = 2;

export const useLightboxStyles = createStyles(a => {
  const {color, space, radius, size} = a.tokens;
  return {
    root: {box: {flex: 1, backgroundColor: color.onLight}},
    bar: {
      top: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: space.s2,
        gap: space.s2,
      },
      nav: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: space.s2,
        gap: space.s4,
      },
    },
    media: {
      area: {flex: 1, paddingHorizontal: space.s4, justifyContent: 'center'},
      zoom: {flexGrow: 1, justifyContent: 'center'},
      image: {flex: 1, width: '100%'},
      video: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.s2,
        borderWidth: size.borderWidth,
        borderColor: color.onDark,
        borderRadius: radius.container,
        padding: space.s4,
      },
    },
    caption: {box: {paddingHorizontal: space.s3, paddingTop: space.s2}},
    counter: {box: {paddingHorizontal: space.s2}},
    /** Doc-site examples only. */
    sample: {
      column: {gap: space.s3, alignItems: 'flex-start'},
    },
  };
});
