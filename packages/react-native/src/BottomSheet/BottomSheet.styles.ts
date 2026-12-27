// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet styles and gesture constants.
 * Height budgets (core BottomSheet.doc.mjs): `hug` fits its content up to 92 % of the window, `capped` is ~62 %,
 * `tall` ~92 %. The drawn panel imitates the system sheet (on every platform): it uses
 * `color.backgroundSurface`, top corners `radius.page` (the theme's largest finite radius, near iOS 26's sheet and Material 3's 28 dp),
 * `shadow.high`, and no border. Content padding is the theme's container inset `space.s4` (core's default) or the `padding` step
 * through Stack's `spaceValue`; every height (`hug` included) adds the app-fed `useInsets().bottom` under it
 * (DECISIONS B3: zero when the app feeds no insets). The grabber is a `space.s9` × `space.s1` bar in `a.border()`,
 * `radius.full`, `space.s1_5` from the top edge (UIKit's 36 × 5 pt bar, 5 pt down), in a `space.s6` strip that is the drag region.
 * Stacked sheets recede (core): the nearest covered sheet scales to 0.96 and lifts `space.s2`, deeper ones 0.92 and
 * `space.s4` (SHEET_STACK), on the settle spring; a covered panel also takes the page scrim's colour at the peek
 * scrim's strength, as UIKit dims a page sheet another sheet covers (the page itself still dims once). Under Reduce
 * Motion the covered sheet does not scale or move: it only dims, at once. Swipe: a drag past a quarter of the panel's height or released faster than 0.5 dp/ms dismisses (when
 * the purpose allows); 6 dp of vertical travel claims the gesture (SHEET_SWIPE: CommandPalette's sheet still
 * dismisses by that rule). The scrim is Overlay's `scrimColors(a).dark`.
 * Detents (core snapOffsets.ts and useSheetGestures.ts, in dp and ms): stops closer than 48 dp merge; a shortest stop
 * showing a quarter of the sheet or less is a peek, where the scrim thins to 0.3; a release is judged where the sheet
 * would coast (UIKit's 0.998/ms deceleration: velocity × 499 ms) once the drag has travelled 48 dp; past the lowest
 * stop by 0.4 of its visible height it dismisses. Motion (SHEET_MOTION): springs in UIKit's response/damping-ratio form
 * (critically damped, 0.5 s response: the `.smooth` system spring; not measured from UISheetPresentationController). A
 * settle is that spring from the release velocity; open and close follow it as a timed curve (they start at rest). A drag past the top stop, or below the lowest stop of a
 * sheet that may not be dismissed, rubber-bands with UIScrollView's curve (coefficient 0.55 over the sheet's height).
 * Past the top stop the panel lifts at most `space.s12`, over a skirt in the panel colour at the bottom edge.
 * The adjustable height control is the grab bar's `space.s12` × strip-height box.
 */
import {scrimColors} from '../Overlay/Overlay.styles';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {elevatedSurface} from '../theme/elevated';

export const SHEET_HEIGHT_FRACTION = {
  hug: 0.92,
  capped: 0.62,
  tall: 0.92,
} as const;
export const SHEET_SWIPE = {
  dismissFraction: 0.25,
  dismissVelocity: 0.5,
  claim: 6,
} as const;
/** The most a drag lifts the panel past its top stop (the skirt's height). */
export const sheetLiftLimit = (space: {readonly s12: number}): number =>
  space.s12;
export const SHEET_DETENTS = {
  dedup: 48,
  peekMaxRatio: 0.25,
  peekScrim: 0.3,
  dismissOvershoot: 0.4,
  projectionFactor: 0.998 / (1 - 0.998),
  projectionMinTravel: 48,
} as const;
/** Core's recede steps for a covered sheet: index 1 the nearest covered sheet, 2 every deeper one. */
export const SHEET_STACK = {
  scale: [1, 0.96, 0.92],
  lift: ['s0', 's2', 's4'],
  coveredDim: SHEET_DETENTS.peekScrim,
} as const;
/** UIKit-style springs (response in seconds, damping ratio) and the rubber band (internal/detents springFromResponse, rubberBand). */
export const SHEET_MOTION = {
  /** Settle and present: the theme's `smooth` spring (0.5 s, no bounce: UIKit's sheet; theme/springs). */
  spring: 'smooth',
  rubberBand: 0.55,
  rest: {restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5},
} as const;

export const useBottomSheetStyles = createStyles(a => {
  const {color, space, radius, shadow} = a.tokens;
  return {
    host: {
      fill: {flex: 1, justifyContent: 'flex-end'},
      /** The native keyboard lift's dock (Android): over the whole window, the panel's level at its bottom. */
      lift: {justifyContent: 'flex-end'},
      layer: {position: 'absolute', bottom: 0, start: 0, end: 0},
      inPlace: {alignSelf: 'stretch'},
    },
    scrim: {
      box: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
      paint: {backgroundColor: scrimColors(a).dark},
    },
    panel: {
      box: {
        // iOS dark: the elevated level (theme/elevated.ts), as UIKit's presented sheets.
        backgroundColor: elevatedSurface(a, 1, color.backgroundSurface),
        borderTopStartRadius: radius.page,
        borderTopEndRadius: radius.page,
        overflow: 'hidden',
        ...shadowStyle(shadow.high),
      },
      /** Under the panel at the bottom edge: covers what a lift past the top stop uncovers. */
      skirt: {
        position: 'absolute',
        bottom: 0,
        start: 0,
        end: 0,
        height: space.s12,
        backgroundColor: elevatedSurface(a, 1, color.backgroundSurface),
      },
      /** The opaque surface faded over the glass when the sheet's paint changes at settle (the glass never fades): the settled panel's own colour (its dark elevated surface on iOS). */
      cover: {backgroundColor: elevatedSurface(a, 1, color.backgroundSurface)},
      /** The native drag view around the panel's content (platform/gestures dragSnap): the panel's size, no paint. */
      dragFill: {flex: 1},
      dragHug: {flexShrink: 1},
    },
    /** The native sheet's content root: the system draws the container, so nothing here paints a surface. */
    native: {
      fill: {flex: 1},
      strip: {height: space.s6},
    },
    recede: {
      /** Over a covered panel (inside it, clipped by its corners): the scrim colour, its opacity driven by the depth (SHEET_STACK.coveredDim). */
      dim: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        backgroundColor: scrimColors(a).dark,
      },
    },
    handle: {
      strip: {
        height: space.s6,
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: space.s1_5,
      },
      bar: {
        width: space.s9,
        height: space.s1,
        borderRadius: radius.full,
        backgroundColor: a.border(),
      },
      /** iOS: the sheet's heading element covers the handle strip (a real frame; the strip stays the drag region). */
      title: {position: 'absolute', top: 0, right: 0, bottom: 0, left: 0},
      /** With snap points: the adjustable height control around the bar, over the iOS heading. */
      adjust: {
        minWidth: space.s12,
        height: space.s6,
        marginTop: -space.s1_5,
        paddingTop: space.s1_5,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'flex-start',
      },
    },
    /**
     * Close: trailing in the grabber's strip (RTL follows `flex-end`), drawn for every `info` sheet. The row tucks up
     * into the strip so the small IconButton (its hit target 44 pt through the button's hit slop) sits beside the
     * grabber, not on a row of its own.
     */
    close: {
      row: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingHorizontal: space.s2,
        marginTop: -(space.s6 - space.s1),
      },
    },
    body: {
      hug: {flexGrow: 0},
      fill: {flex: 1},
      /** Capped and tall bodies: the content fills the visible height, so a step can pin its action to the bottom. */
      grow: {flexGrow: 1},
      padding: {padding: space.s4},
      /** The pinned header (library addition): the body's inline and top inset; the body's own top inset follows it. */
      header: {paddingHorizontal: space.s4, paddingTop: space.s4},
      /** The pinned footer (library addition): actions below the scrolling body, `space.s3` above them (core's sheet footer) and the sheet's own `space.s4` inline inset (core's Tokenizer and PowerSearch sheets inset their body, footer included, by `--spacing-3`). */
      footer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s2,
        paddingHorizontal: space.s4,
        paddingTop: space.s3,
      },
    },
    /** Doc-site examples only. */
    sample: {
      column: {gap: space.s2, alignItems: 'flex-start'},
      list: {gap: space.s3},
      row: {minHeight: MIN_TOUCH_TARGET, justifyContent: 'center'},
      /** The share sheet's photo tile. */
      thumbnail: {
        width: space.s12,
        height: space.s12,
        borderRadius: radius.element,
        backgroundColor: color.backgroundMuted,
        alignItems: 'center',
        justifyContent: 'center',
      },
      /** A multi-step flow's step: its rows, then its action at the bottom of the sheet. */
      step: {flexGrow: 1, gap: space.s4},
      action: {marginTop: 'auto', paddingTop: space.s2},
      /** A switched panel and its title row (Back above the title). */
      panel: {gap: space.s3},
      panelTitle: {gap: space.s1, alignItems: 'flex-start'},
    },
  };
});
