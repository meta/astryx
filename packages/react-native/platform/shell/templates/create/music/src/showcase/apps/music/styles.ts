// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Music app's styles and geometry, all from tokens and the text scale (no literal colours or spacing).
 */
import {useWindowDimensions} from 'react-native';
import type {Astryx} from '@astryxdesign/react-native';
import {STACK_AT_TEXT_SCALE} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useAstryx} from '@astryxdesign/react-native';

/** Grid columns for album tiles: two on a phone, one at the largest text sizes, more on a wide screen. */
export function albumColumns(a: Astryx, width: number): number {
  if (a.textScale >= STACK_AT_TEXT_SCALE) {
    return 1;
  }
  const minTile = a.tokens.size.elementLg * 3.5;
  return Math.max(
    2,
    Math.floor(
      (width - a.tokens.space.s4 * 2 + a.tokens.space.s4) /
        (minTile + a.tokens.space.s4),
    ),
  );
}

export function useAlbumColumns(): number {
  const a = useAstryx();
  const {width} = useWindowDimensions();
  return albumColumns(a, width);
}

/** A rail card's width: a large card shows most of one card and a peek of the next; a small one about 2.3 per row. */
export function railCardWidth(
  a: Astryx,
  width: number,
  kind: 'large' | 'small',
): number {
  const usable = width - a.tokens.space.s4 * 2;
  const scale = a.textScale >= STACK_AT_TEXT_SCALE ? 1.25 : 1;
  return Math.round(
    kind === 'large'
      ? Math.min(usable * 0.8, a.tokens.size.elementLg * 8)
      : Math.min(usable / 2.3, a.tokens.size.elementLg * 4.2) * scale,
  );
}

/** The album page's hero art side: about three-fifths of the width, capped. */
export function heroSide(a: Astryx, width: number): number {
  return Math.round(Math.min(width * 0.62, a.tokens.size.elementLg * 7));
}

/** The mini player's artwork side. */
export const miniArtSide = (a: Astryx): number => a.tokens.size.elementLg;

/** Track-row leading slot (number or bars) width: fits two digits at the current text size. */
export const trackLeadingWidth = (a: Astryx): number =>
  Math.round(a.tokens.space.s6 * Math.max(1, a.textScale));

export const useMusicStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: c.backgroundBody},
    fill: {flex: 1},
    content: {paddingTop: space.s2, gap: space.s6},
    gutter: {paddingHorizontal: space.s4},
    section: {gap: space.s3},
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s2,
      paddingHorizontal: space.s4,
    },
    railCard: {gap: space.s2},
    tileWords: {gap: space.s0_5},
    hero: {
      alignItems: 'center',
      gap: space.s3,
      paddingHorizontal: space.s4,
      paddingTop: space.s2,
    },
    heroActions: {
      flexDirection: 'row',
      gap: space.s3,
      alignSelf: 'stretch',
      paddingHorizontal: space.s4,
    },
    heroAction: {flex: 1},
    footer: {
      paddingHorizontal: space.s4,
      paddingTop: space.s2,
      gap: space.s1,
    },
    rowArt: {width: a.tokens.size.elementLg, height: a.tokens.size.elementLg},
    trackLeading: {
      width: trackLeadingWidth(a),
      alignItems: 'center',
      justifyContent: 'center',
    },
    trackEnd: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    categoryTile: {
      minHeight: a.tokens.size.elementLg * 2 * Math.max(1, a.textScale * 0.8),
      justifyContent: 'flex-end',
    },
    scopes: {paddingHorizontal: space.s4},
    // Mini player
    // The row fills the tabs host's 48 accessory on both platforms (UIKit's tab accessory; Android's 48dp slot), its
    // content centred with no vertical padding of its own: Apple Music's mini player, and the even inset of Material's
    // mini player above the navigation bar.
    mini: {
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingVertical: space.s0,
      paddingStart: space.s2,
      paddingEnd: space.s1,
    },
    miniFill: {flexGrow: 1},
    miniControl: {
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    miniOpen: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      borderRadius: radius.element,
      overflow: 'hidden',
    },
    miniArt: {width: miniArtSide(a), height: miniArtSide(a)},
    // Two large IconButtons: s3 apart, so their minimum-target hit regions keep at least 8 pt between them (R8).
    miniControls: {flexDirection: 'row', alignItems: 'center', gap: space.s3},
    miniWords: {flex: 1, gap: space.s0},
    // Now Playing
    npWash: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      left: space.s0,
      right: space.s0,
    },
    npContent: {flexGrow: 1, paddingHorizontal: space.s6, gap: space.s5},
    grabberHit: {
      alignSelf: 'center',
      paddingVertical: space.s2,
      paddingHorizontal: space.s6,
    },
    grabber: {
      width: space.s10,
      height: space.s1,
      borderRadius: radius.full,
      backgroundColor: c.borderEmphasized,
    },
    npArtFrame: {
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'center',
    },
    npArtShadow: {
      borderRadius: radius.container,
      boxShadow: a.tokens.shadow.high,
    },
    npTitleRow: {flexDirection: 'row', alignItems: 'center', gap: space.s3},
    npTitleWords: {flex: 1, gap: space.s0_5},
    npTimes: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: space.s2,
    },
    // Transport order stays left to right in RTL layouts, as the platforms' media controls do (the glyphs never mirror).
    npTransport: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-evenly',
      direction: 'ltr',
    },
    npVolume: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    npVolumeSlider: {flex: 1},
    npTools: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
    },
    lyrics: {gap: space.s4, paddingVertical: space.s4},
    lyricsEmpty: {justifyContent: 'center'},
    centerOver: {alignItems: 'center', justifyContent: 'center'},
    // Queue
    queueHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      paddingHorizontal: space.s4,
      paddingTop: space.s5,
    },
    queueToggles: {
      flexDirection: 'row',
      gap: space.s2,
      paddingHorizontal: space.s4,
      flexWrap: 'wrap',
    },
    queueContent: {gap: space.s4},
    reorder: {flexDirection: 'row', gap: space.s1},
    // A queue row's own fill (the sheet's surface), so rows passing each other in a move cover one another as UIKit's
    // opaque cells do instead of drawing their titles see-through over each other.
    queueRowFill: {backgroundColor: c.backgroundSurface},
  };
});
