// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Calendar app's styles and geometry, all from tokens: the top bar, the time grid (hour height, gutter, blocks, the
 * now-line), agenda and detail rows, and a calendar's colours (a token colour family per calendar).
 */
import type {ColorValue} from 'react-native';
import type {
  Astryx,
  ColorValue as TokenColor,
} from '@astryxdesign/react-native';
import {iosDefaultTheme} from '@astryxdesign/react-native';
import {MIN_TOUCH_TARGET} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {ShowcaseTone} from '../../registry';
import {toneColors} from '../../styles';

/** A calendar's colours: its block fill, its ink (bar, dot, swatch) and its text on the fill. */
export function calendarColors(
  a: Astryx,
  tone: ShowcaseTone,
): {fill: ColorValue; ink: ColorValue; text: ColorValue} {
  const c = a.tokens.color;
  const inks: Record<ShowcaseTone, ColorValue> = {
    blue: c.iconBlue,
    cyan: c.iconCyan,
    gray: c.iconGray,
    green: c.iconGreen,
    orange: c.iconOrange,
    pink: c.iconPink,
    purple: c.iconPurple,
    red: c.iconRed,
    teal: c.iconTeal,
    yellow: c.iconYellow,
  };
  const {fill, mark} = toneColors(a, tone);
  return {fill, ink: inks[tone], text: mark};
}

/**
 * iOS's system red and the white words on it, from the iOS Default theme's tokens (its `error` is UIKit's systemRed,
 * measured on iOS 26.2: light, dark and Increase Contrast), in the reader's appearance whatever the app's theme: Apple
 * Calendar draws its now marker (the pill and the line) in system red in every mode.
 */
export function systemRed(a: Astryx): {fill: TokenColor; words: TokenColor} {
  const mode = a.mode === 'dark' ? 'dark' : 'light';
  const contrast = a.isIncreaseContrast
    ? iosDefaultTheme.increasedContrast?.[mode].color?.error
    : undefined;
  return {
    fill: contrast ?? iosDefaultTheme[mode].color.error,
    words: iosDefaultTheme[mode].color.onError,
  };
}

/**
 * The most the reader's text size grows the time grid's gutter, and the now label in it. iOS 26.2 Calendar's Day view
 * caps its gutter the same way: about 62 pt at the default size and 93 pt at the largest accessibility size (1.5x),
 * while its hours keep growing taller, so the events keep most of the width.
 */
export const GUTTER_MAX_SCALE = 1.5;
/** The most an hour label's numeral grows ("11" in "11 PM"): iOS 26.2 Calendar's grows about 2.2x at AX5. */
export const HOUR_NUMERAL_MAX_SCALE = 2.2;
/** The most an hour label's day period or other words grow ("PM"): about 1.6x in iOS 26.2 Calendar at AX5. */
export const HOUR_SUFFIX_MAX_SCALE = 1.6;

/**
 * The time grid's metrics: an hour's height (grown with the text size), the hour-label gutter (grown up to
 * GUTTER_MAX_SCALE), the smallest block, and the nudges that centre an hour label (numeral grown up to
 * HOUR_NUMERAL_MAX_SCALE) and the now label (up to GUTTER_MAX_SCALE) on their lines, and the now pill's side padding.
 */
export function gridMetrics(a: Astryx): {
  hour: number;
  gutter: number;
  minBlock: number;
  hourNudge: number;
  nowNudge: number;
  nowPad: number;
  hourGap: number;
} {
  const {space} = a.tokens;
  // Below a cap a metric grows exactly as before (`a.scaled`); past it, it holds at the cap.
  const upTo = (max: number, dp: number) =>
    a.textScale > max ? dp * max : a.scaled(dp);
  return {
    hour: a.scaled(space.s12 + space.s4),
    gutter: upTo(GUTTER_MAX_SCALE, space.s12 + space.s6),
    minBlock: a.scaled(space.s5),
    hourNudge: upTo(HOUR_NUMERAL_MAX_SCALE, space.s5) / 2,
    nowNudge: upTo(GUTTER_MAX_SCALE, space.s5) / 2,
    // The now pill's side padding grows with its words, to the same cap.
    nowPad: upTo(GUTTER_MAX_SCALE, space.s1),
    // The numeral-to-day-period gap, a fixed 3 pt: the glyphs' side bearings grow with the text and supply the rest.
    // iOS 26.2 Calendar measures 5.0 to 5.3 pt ink to ink at the default size and 7.4 to 8.4 pt at AX5; a 4 pt gap drew
    hourGap: space.s1 * 0.75,
  };
}

export function gutterLabelCap(
  a: Astryx,
  max: number = GUTTER_MAX_SCALE,
): number {
  return Math.max(1, max / (a.typeScale > 0 ? a.typeScale : 1));
}

export const useCalendarAppStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius} = a.tokens;
  const grid = gridMetrics(a);
  const border = a.tokens.size.borderWidth;
  const red = systemRed(a);
  return {
    screen: {flex: 1, backgroundColor: c.backgroundBody},
    fill: {flex: 1},
    // Top bar: the title (the month, or the day in Day view) and its actions, then the view switch.
    topBar: {
      paddingHorizontal: space.s4,
      paddingBottom: space.s2,
      gap: space.s2,
      backgroundColor: c.backgroundBody,
    },
    /** The title keeps its words whole: where it and the actions do not fit on one line (large text), the actions wrap under it. */
    // Search and New Event are iOS 26 bar buttons: 44 pt glass circles 8 pt apart (Showcase icon-button references).
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      marginStart: 'auto',
    },
    // Month
    monthScroll: {paddingBottom: space.s10},
    dayHeading: {
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
      paddingBottom: space.s1,
    },
    empty: {
      paddingHorizontal: space.s4,
      paddingVertical: space.s4,
      alignItems: 'center',
    },
    // A calendar's colour bar at a row's leading edge.
    bar: {
      width: space.s1,
      alignSelf: 'stretch',
      minHeight: space.s8,
      borderRadius: radius.full,
    },
    // Day and week: the strip of days, the all-day row and the grid.
    strip: {
      flexDirection: 'row',
      paddingHorizontal: space.s2,
      paddingBottom: space.s2,
    },
    stripDay: {
      flex: 1,
      alignItems: 'center',
      gap: space.s1,
      paddingVertical: space.s1,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: radius.container,
    },
    // The day disc: its side (grown with the text size, capped by its column) is set in DayStrip.
    stripDisc: {
      maxWidth: '100%',
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: space.s1,
    },
    stripDiscToday: {backgroundColor: c.accentMuted},
    stripDiscSelected: {backgroundColor: c.accent},
    weekHead: {
      flexDirection: 'row',
      paddingStart: grid.gutter,
      borderBottomWidth: border,
      borderColor: a.border(),
    },
    weekHeadDay: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: space.s1,
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: 'center',
    },
    // The Week marker at the accessibility sizes: a rounded square (as iOS 26.2 Calendar's today marker) of a fixed side
    // (set in WeekHead) bounded by its column.
    weekDiscLarge: {borderRadius: radius.container},
    allDayRow: {
      flexDirection: 'row',
      borderBottomWidth: border,
      borderColor: a.border(),
      paddingVertical: space.s1,
    },
    allDayLabel: {
      width: grid.gutter,
      paddingEnd: space.s2,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    allDayColumn: {flex: 1, gap: space.s0_5, paddingHorizontal: space.s0_5},
    allDayChip: {
      borderRadius: radius.element,
      paddingHorizontal: space.s1_5,
      paddingVertical: space.s0_5,
      minHeight: a.scaled(space.s6),
      justifyContent: 'center',
    },
    gridBody: {flexDirection: 'row', height: grid.hour * 24},
    gutter: {width: grid.gutter},
    hourLabel: {position: 'absolute', end: space.s2, alignItems: 'flex-end'},
    // An hour label's runs side by side on one baseline; the words may wrap in their own run (never cut).
    hourParts: {flexDirection: 'row', alignItems: 'baseline'},
    hourPartWords: {flexShrink: 1},
    // The numeral-to-day-period gap (gridMetrics.hourGap), not a space glyph that shrinks with the smaller day period.
    hourPartGap: {marginStart: grid.hourGap},
    // "Noon": centred on its line in the numeral's band (overflowing it equally if a large size grows it taller).
    hourNoon: {height: grid.hourNudge * 2, justifyContent: 'center'},
    columns: {flex: 1, flexDirection: 'row'},
    column: {flex: 1, borderStartWidth: border, borderColor: a.border()},
    columnWeekend: {backgroundColor: c.backgroundMuted},
    hourLine: {
      position: 'absolute',
      top: space.s0,
      start: space.s0,
      end: space.s0,
      height: border,
      backgroundColor: a.border(),
    },
    block: {
      position: 'absolute',
      borderRadius: radius.element,
      overflow: 'hidden',
      flexDirection: 'row',
    },
    blockBar: {width: space.s1},
    blockBody: {
      flex: 1,
      paddingHorizontal: space.s1,
      paddingVertical: space.s0_5,
    },
    // The now marker, as iOS 26.2 Calendar draws it: a system-red line across today's column, and in the gutter a
    // system-red pill of white words (the time only) at the gutter's trailing side, running straight into the line with
    // no dot (about 17 pt tall at the default text size). The label box is the line's band, a fixed height: a taller
    // (wrapped) pill overflows it equally above and below (centred cross-axis), so it stays centred on the line; a
    // minHeight would grow the box downward only.
    // It starts over the column's own leading hairline, so the line runs unbroken from the pill's join (as Apple's does).
    nowLine: {
      position: 'absolute',
      start: -border,
      end: space.s0,
      height: border * 2,
      backgroundColor: red.fill,
    },
    nowLabel: {
      position: 'absolute',
      start: space.s0,
      width: grid.gutter,
      height: grid.nowNudge * 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    nowPill: {
      flexShrink: 1,
      borderRadius: radius.full,
      paddingHorizontal: grid.nowPad,
      backgroundColor: red.fill,
    },
    nowJoin: {width: space.s1, height: border * 2, backgroundColor: red.fill},
    nowText: {color: red.words, textAlign: 'center'},
    onAccentText: {color: c.onAccent},
    slot: {position: 'absolute', start: space.s0, end: space.s0},
    pressedOverlay: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
      backgroundColor: c.overlayPressed,
    },
    // List
    sectionHeader: {
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
      paddingBottom: space.s1,
      backgroundColor: c.backgroundBody,
      flexDirection: 'row',
      gap: space.s2,
      alignItems: 'baseline',
    },
    // Detail
    detail: {padding: space.s4, gap: space.s5, paddingBottom: space.s12},
    detailTitleRow: {
      flexDirection: 'row',
      gap: space.s3,
      alignItems: 'flex-start',
    },
    detailSwatch: {
      width: space.s3,
      height: space.s3,
      borderRadius: radius.full,
      marginTop: space.s2,
    },
    detailTitle: {flex: 1, gap: space.s1},
    detailRow: {flexDirection: 'row', gap: space.s3, alignItems: 'flex-start'},
    detailRowText: {flex: 1, gap: space.s0_5},
    detailIcon: {
      width: a.scaled(space.s6),
      alignItems: 'center',
      paddingTop: space.s0_5,
    },
    attendee: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      minHeight: MIN_TOUCH_TARGET,
    },
    attendeeName: {flex: 1},
    // Editor
    sheet: {flex: 1, backgroundColor: c.backgroundBody},
    sheetBar: {
      minHeight: MIN_TOUCH_TARGET + space.s2,
      justifyContent: 'center',
    },
    sheetTitle: {flex: 1, alignItems: 'center'},
    /** The title's own line under Cancel and Add at the accessibility sizes. */
    sheetTitleLine: {alignItems: 'center'},
    form: {
      paddingHorizontal: space.s4,
      paddingBottom: space.s12,
      gap: space.s4,
    },
    group: {
      gap: space.s3,
      padding: space.s3,
      borderRadius: radius.container,
      backgroundColor: c.backgroundCard,
      borderWidth: border,
      borderColor: a.border(),
    },
    /** Starts / Ends: the word at the leading edge, the date and time pills after it (they wrap under it at large text). */
    dateRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space.s2,
      minHeight: MIN_TOUCH_TARGET,
    },
    dateRowLabel: {flexGrow: 1},
    pills: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.s2,
      alignItems: 'center',
    },
    swatches: {flexDirection: 'row', flexWrap: 'wrap', gap: space.s2},
    swatch: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    swatchSelected: {borderWidth: border * 2, borderColor: c.textPrimary},
    swatchDot: {
      width: space.s7,
      height: space.s7,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Search
    searchBar: {paddingHorizontal: space.s4, paddingVertical: space.s2},
  };
});
