// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * VisuallyHidden styles.
 * `root` is the component and holds no theme value: it paints nothing and takes no space, so it is the same
 * under every theme, which is the point.
 * - `position: 'absolute'` takes it out of the flow, so siblings lay out as if it were absent.
 * - A 1 × 1 clip, not 0 × 0: Android's accessibility tree drops a view with an empty visible rectangle
 *   (`isVisibleToUser`), and VoiceOver needs a frame to put its cursor on. No negative margin (the web's sr-only
 *   pattern): absolute already takes no space, and at a screen's top-leading corner `margin: -1` put the frame entirely
 *   off screen, where iOS leaves it out of the accessibility tree (the scanner's hidden heading, first child of a
 *   full-screen root, never reached VoiceOver).
 * - Transparent text: the 1 × 1 clip would otherwise show a dot of the first glyph.
 * `sample` styles the doc-site preview only (the visible items around the hidden words).
 */
import {createStyles} from '../styles/createStyles';

const CLIP = 1;

export const useVisuallyHiddenStyles = createStyles(a => {
  const {color, space, radius, size} = a.tokens;
  return {
    root: {
      clip: {
        position: 'absolute',
        width: CLIP,
        height: CLIP,
        overflow: 'hidden',
        color: 'transparent',
      },
    },
    sample: {
      group: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space.s2,
        paddingVertical: space.s2,
      },
      item: {
        paddingHorizontal: space.s3,
        paddingVertical: space.s1,
        borderRadius: radius.full,
        borderWidth: size.borderWidth,
        borderColor: a.border(),
        backgroundColor: color.backgroundCard,
      },
      itemText: {color: color.textPrimary},
      row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s1,
        paddingVertical: space.s2,
      },
      supporting: {color: color.textSecondary},
    },
  };
});
