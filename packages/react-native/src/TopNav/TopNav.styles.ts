// Copyright (c) Meta Platforms, Inc. and affiliates.

// TopNav styles (rn-library.md section 4; proposal B §2.2). Core TopNav `base`: a transparent row (the shell's nav area
// paints behind it; AppShell's `section` variant draws the rule under it) with `space.s2` padding on every side (plus
// the app-fed insets when no frame owns them), `space.s4` between the heading and the start items (core `leftSection`)
// and `space.s1` between items. With centerContent the start and end sides share the rest equally, so the centre stays
// centred (core's three-column grid). The start strip's edge fades are drawn in `color.backgroundSurface` (`fadeSurface`).

import {createStyles} from '../styles/createStyles';

export const useTopNavStyles = createStyles(a => {
  const {space, color: c} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: space.s4,
      padding: space.s2,
    },
    /** The colour the start strip's edge fades blend from (TopNav/internal/edgeFade). */
    fadeSurface: {backgroundColor: c.backgroundSurface},
    heading: {flexShrink: 0, maxWidth: '50%'},
    /** With centerContent the heading may use its whole side (half the bar's rest): a 50% cap there squeezed "Acme" to a sliver. */
    sideHeading: {flexShrink: 0, maxWidth: '100%'},
    /**
     * The start strip takes the room the bar leaves, and has no width of its own (`flexBasis` and `width` 0): a scroll
     * view measured at its content's width made a bar in a shrink-wrapping parent as wide as all its items, so the end
     * actions ran off the screen instead of the strip scrolling.
     */
    start: {
      scroll: {flexGrow: 1, flexShrink: 1, flexBasis: 0, width: 0, minWidth: 0},
      fill: {flexGrow: 1},
      content: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    },
    /** The edge fades over a start strip with items out of view (TopNav/internal/edgeFade): a band one `space.s8` wide. */
    fade: {
      box: {position: 'absolute', top: 0, bottom: 0, width: space.s8},
      start: {start: 0},
      end: {end: 0},
    },
    spacer: {flexGrow: 1},
    end: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      flexShrink: 0,
    },
    side: {
      // Zero basis and width: under React Native's Yoga a side otherwise starts from its content's width, and the wider
      // side pushed the centre off the centre line (the Toolbar device review found the same).
      start: {
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 0,
        width: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s4,
        minWidth: 0,
      },
      end: {
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 0,
        width: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: space.s1,
        minWidth: 0,
      },
    },
    /**
     * Large text with centerContent: the sides at their own widths (the heading unsqueezed), the centre after the start
     * side, and what does not fit wraps to a second line (`space.s2` below), the end side keeping its actions at the end.
     */
    startLed: {
      root: {flexWrap: 'wrap', rowGap: space.s2},
      start: {
        flexGrow: 0,
        flexShrink: 0,
        flexBasis: 'auto',
        width: 'auto',
        maxWidth: '100%',
      },
      end: {flexGrow: 1, flexShrink: 0, flexBasis: 'auto', width: 'auto'},
    },
    center: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
    },
    items: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      flexShrink: 1,
    },
    /** Doc-site examples only. */
    sample: {frame: {alignSelf: 'stretch', paddingVertical: space.s3}},
  };
});
