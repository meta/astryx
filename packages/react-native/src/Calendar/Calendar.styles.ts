// Copyright (c) Meta Platforms, Inc. and affiliates.

// Calendar styles (rn-library.md section 4; proposal B §2.2). The month header, weekday row, day grid and week-number
// column; the shared table every B15 picker draws its calendar with. Core: Calendar/styles.ts (`calendarStyles`,
// `monthGridStyles`, `dayCellStyles`, `dayCellTheme`); docs/parity/web-parity.md lists every part against it. A day
// cell is the platform touch floor tall and a seventh of the month wide (core: `size.elementMd`); the day disc is the
// small element size grown with the text size (core `size.elementSm`).
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

/** Columns of a week row. */
export const DAYS_PER_WEEK = 7;
/** Core: the month navigation arrows. */
export const CALENDAR_NAV_ICONS = {
  previous: 'chevronLeft',
  next: 'chevronRight',
} as const;
/** Core dayCellTheme.dayToday / dayTodayInRange: today's ring is `inset 0 0 0 1px` (a literal in core, not a token). */
export const CALENDAR_TODAY_RING_WIDTH = 1;
/** The week-number column's share of a touch floor. */
const WEEK_NUMBER_COLUMN = 0.75;

export const useCalendarStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  const disc = Math.max(a.scaled(a.tokens.size.elementSm), 0);
  const day = textStyle(a, 'body');
  const semibold = a.fonts.resolve(
    a.tokens.font.family.body,
    a.tokens.font.weight.semibold,
  );
  const normal = a.fonts.resolve(
    a.tokens.font.family.body,
    a.tokens.font.weight.normal,
  );
  /**
   * A single month's column floor before its weekday heads are measured: the day disc alone. With `space.s1` either side
   * the floor (disc + 2 · s1, 58 pt at AX1) times seven ran past a 402 pt phone's 378 pt content width and clipped
   * Saturday; at the floor the discs touch, and the columns grow from it wherever there is room. The days keep
   * vertical-only hit slop (they touch). Once measured, the widest weekday head plus `space.s0_5` either side raises the
   * floor where it is wider than the disc (`columnFloorOf`).
   */
  const column = disc;
  /** A day mark's diameter (`dayMarks`): one spacing step, grown with the text size like the disc. */
  const mark = a.scaled(sp.s1);
  const ring = (color: typeof c.textPrimary) => ({
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 0,
        spreadDistance: CALENDAR_TODAY_RING_WIDTH,
        color,
        inset: true,
      },
    ],
  });
  return {
    root: {alignSelf: 'stretch'},
    /** The public Calendar on a screen: core calendarStyles.calendar's inset. Inside a picker's BottomSheet the sheet's own padding replaces it. */
    standalone: {padding: sp.s3},
    months: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: sp.s4,
      alignSelf: 'stretch',
    },
    /**
     * Each month asks for seven touch floors, so two sit side by side only where both fit and wrap below each other on a
     * phone; one month shrinks in a narrower container (its columns keep the disc's floor, `columnShrinks`). Core's grid
     * rows touch (no gap).
     */
    month: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: DAYS_PER_WEEK * MIN_TOUCH_TARGET,
    },
    /**
     * One month never shrinks below its columns' floor: a parent that sizes to its content measures the month from it
     * (without it the month collapsed to its header there).
     */
    monthSingle: {minWidth: DAYS_PER_WEEK * column},
    monthSingleWeekNumbers: {
      minWidth: DAYS_PER_WEEK * column + MIN_TOUCH_TARGET * WEEK_NUMBER_COLUMN,
    },
    /**
     * As tall as a month arrow (an IconButton `md`, core's `size.elementMd` header): the arrows reach the touch floor by
     * their own hit slop (ButtonFrame), into this row's bottom margin below and the room above the row, so the row adds
     * no empty band around them. Where nothing sits above the row inside a clipping parent (the date popover's scroll
     * body), `headerSlopInset` keeps that room inside it: a touch area never reaches past a clipping parent.
     */
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: a.scaled(a.tokens.size.elementMd),
      gap: sp.s2,
      marginBottom: sp.s2,
    },
    /** The arrows' top hit slop, as room above the header row (none once the text-scaled arrow meets the floor). */
    headerSlopInset: {
      paddingTop: Math.ceil(
        Math.max(0, MIN_TOUCH_TARGET - a.scaled(a.tokens.size.elementMd)) / 2,
      ),
    },
    title: {
      ...textStyle(a, 'label'),
      ...semibold,
      color: c.textPrimary,
      flexGrow: 1,
      flexShrink: 1,
      textAlign: 'center',
    },
    /** At large text the title has the header's whole width, on its own line over the arrows (no mid-word break). */
    titleStacked: {alignSelf: 'stretch', marginBottom: sp.s1},
    /** Between the arrows where the title sits above them. */
    headerFill: {flexGrow: 1},
    /** A month arrow's wrapper: sized by the arrow, centred by the header row. */
    nav: {flexShrink: 0},
    /** Holds the place of a month arrow (an IconButton `md` square) so every title is centred over its own grid. */
    navSpacer: {width: a.scaled(a.tokens.size.elementMd)},
    row: {flexDirection: 'row', alignItems: 'stretch'},
    /**
     * Core monthGridStyles.dayName: `size.elementMd` + `space.s1` tall, the extra step as bottom padding. Not grown
     * with the text size: the heads are not press targets, so at large text the row is as tall as its words need
     * (they set the height past the minimum), not the scaled element height above them (an empty band in a popover).
     */
    weekdayCell: {
      flexGrow: 1,
      flexBasis: 0,
      minWidth: MIN_TOUCH_TARGET,
      minHeight: a.tokens.size.elementMd + sp.s1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingBottom: sp.s1,
    },
    weekday: {
      ...textStyle(a, 'supporting'),
      ...normal,
      color: c.textSecondary,
      textAlign: 'center',
    },
    /**
     * A hidden copy of the first month's weekday heads, out of flow and at its own width (as wide as the widest head):
     * measured for the column floor (`columnFloorOf`), never drawn or announced (the weekday row is hidden from
     * assistive technology; the long names are on the cells).
     */
    weekdayMeasure: {
      position: 'absolute',
      top: 0,
      start: 0,
      opacity: 0,
      alignItems: 'flex-start',
    },
    weekNumberCell: {
      minWidth: MIN_TOUCH_TARGET * WEEK_NUMBER_COLUMN,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekNumber: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      textAlign: 'center',
    },
    /** One day: a seventh of the month wide and never under the touch floor either way; the band (range) fills it, the disc sits centred. */
    cell: {
      flexGrow: 1,
      flexBasis: 0,
      minWidth: MIN_TOUCH_TARGET,
      minHeight: MIN_TOUCH_TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    },
    /**
     * In a single month a column keeps only the day disc (cells and weekday heads alike) and
     * grows from there; a day narrower than the touch floor stays that wide (DayCell takes vertical hit slop only, since
     * the days touch). The floor is also the flex basis, so a parent that sizes to its content measures the month's real
     * width.
     */
    columnShrinks: {minWidth: column, flexBasis: column},
    /** Core rangeBg: the band is as tall as the disc and spans the cell. */
    band: {
      position: 'absolute',
      top: (MIN_TOUCH_TARGET - disc) / 2,
      bottom: (MIN_TOUCH_TARGET - disc) / 2,
      start: 0,
      end: 0,
      backgroundColor: c.accentMuted,
    },
    /** Core rangeBgRadiusStart/End: at a range end, a week-row edge or a break the band starts at the disc's edge with a round cap. */
    bandRoundStart: {
      start: '50%',
      marginStart: -disc / 2,
      borderTopStartRadius: a.tokens.radius.full,
      borderBottomStartRadius: a.tokens.radius.full,
    },
    bandRoundEnd: {
      end: '50%',
      marginEnd: -disc / 2,
      borderTopEndRadius: a.tokens.radius.full,
      borderBottomEndRadius: a.tokens.radius.full,
    },
    disc: {
      minWidth: disc,
      height: disc,
      borderRadius: a.tokens.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    discSelected: {backgroundColor: c.accent},
    discToday: ring(c.borderEmphasized),
    discTodayInRange: ring(c.textPrimary),
    discPressed: {backgroundColor: c.overlayPressed},
    dayText: {...day, color: c.textPrimary, textAlign: 'center'},
    dayOutside: {color: c.textSecondary},
    daySelected: {color: c.onAccent},
    dayDisabled: {color: c.textDisabled},
    dayDisabledStrike: {textDecorationLine: 'line-through'},
    /** `dayMarks` (library addition): every day of a marked calendar keeps room under its disc for a row of dots. */
    cellWithMarks: {
      minHeight: MIN_TOUCH_TARGET + mark + sp.s1,
      paddingBottom: mark + sp.s1,
    },
    marks: {
      position: 'absolute',
      bottom: sp.s1,
      start: 0,
      end: 0,
      flexDirection: 'row',
      justifyContent: 'center',
      gap: sp.s0_5,
    },
    mark: {
      width: mark,
      height: mark,
      borderRadius: a.tokens.radius.full,
      backgroundColor: c.textSecondary,
    },
    markDisabled: {backgroundColor: c.textDisabled},
  };
});
