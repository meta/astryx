// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: DateInput, TimeInput, DateTimeInput, DateRangeInput, Calendar, Timestamp, Timer.
 *
 * The control box of every date/time field is the shared field box (`useFieldStyles`), audited in map/field.ts; the
 * entries here cover each field's own words, heights and parts, the calendar grid, the range presets and the Timestamp
 * card rows. React Native draws one picker for every presentation: a BottomSheet holding Calendar's grid (CalendarView)
 * for dates and typed text for times. Core's coarse-pointer pickers (DateInput/TouchDateField, MonthScroller, Wheel,
 * MonthYearWheels; TimeInput/TouchTimeField; DateTimeInput/TouchDateTimeField), its native `<input type=date>` overlays
 * (NativeDateField, nativePickerSegmentStyles), DateTimeInput's time listbox and DateRangeInput's popover frame have no
 * React Native counterpart, so they have no entry; the day disc, band and weekday row are compared against core
 * Calendar, which is what the sheet shows.
 */
import type {ParityEntry} from '../compare';

const F = 'Field/Field.styles.ts#useFieldStyles';
const W = 'Field/inputStyles.stylex.ts#inputWrapperStyles';
const CAL = 'Calendar/Calendar.styles.ts#useCalendarStyles';
const CS = 'Calendar/styles.ts#calendarStyles';
const MG = 'Calendar/styles.ts#monthGridStyles';
const DC = 'Calendar/styles.ts#dayCellStyles';
const DT = 'Calendar/styles.ts#dayCellTheme';
const DRI = 'DateRangeInput/DateRangeInput.styles.ts#useDateRangeInputStyles';
const DRC = 'DateRangeInput/DateRangeInput.tsx#styles';
const DRP = 'DateRangeInput/DateRangePresetList.tsx#styles';
const TS = 'Timestamp/Timestamp.styles.ts#useTimestampStyles';
const TSC = 'Timestamp/TimestampHoverCard.tsx#styles';
const SIZES = ['sm', 'md', 'lg'] as const;

/** A typed date/time field's words, placeholder, disabled words and per-size height against its own core stylex. */
function typedField(component: string, file: string): ParityEntry[] {
  return [
    {
      component,
      part: 'input text',
      variant: 'rest',
      core: [`${file}#styles.input`],
      rn: [`${F}.input`],
      only: ['font', 'color', 'backgroundColor'],
      deliberate: {lineHeight: 'nativeText'},
    },
    {
      component,
      part: 'input text',
      variant: 'placeholder',
      core: [{ref: `${file}#styles.input`, pseudo: '::placeholder'}],
      rn: [`${F}.placeholder`],
      only: ['color'],
    },
    {
      component,
      part: 'input text',
      variant: 'disabled',
      core: [`${file}#styles.input`, `${file}#styles.inputDisabled`],
      rn: [`${F}.input`, `${F}.inputDisabled`],
      only: ['color'],
      deliberate: {color: 'noOpacityDisabled'},
    },
    ...SIZES.map((size): ParityEntry => ({
      component,
      part: 'control height',
      variant: `size=${size}`,
      core: [`Field/inputStyles.stylex.ts#inputRowSizeStyles.${size}`],
      rn: [`${F}.boxSize.${size}`],
      only: ['height'],
    })),
  ];
}

const DAY_REST = [`${DC}.day`, `${DT}.day`];

export const DATES_ENTRIES: readonly ParityEntry[] = [
  // ── DateInput ────────────────────────────────────────────────────────────────────────────────────────────────────
  ...typedField('DateInput', 'DateInput/DateInput.tsx'),
  {
    component: 'DateInput',
    part: 'calendar button',
    variant: 'rest',
    core: ['DateInput/DateInput.tsx#styles.iconButton'],
    // A bare glyph with hit slop, as core's padding-free button (input controls audit D4): no square, no height.
    rn: [
      'Field/internal/FieldGlyphButton.styles.ts#useFieldGlyphButtonStyles.root',
    ],
  },
  // The Astryx field a native dialog opens from (Android's Material pickers, Calendar/internal/PickerTrigger): words as
  // core's input. On iOS the native presentation is UIDatePicker's system pill, which has no token style to compare
  // (upstream-gaps G47).
  {
    component: 'DateInput',
    part: 'native picker field words (Android)',
    variant: 'rest',
    core: ['DateInput/DateInput.tsx#styles.input'],
    rn: [
      'Calendar/internal/PickerTrigger.styles.ts#usePickerTriggerStyles.words',
    ],
    only: ['font', 'color'],
  },
  {
    component: 'DateInput',
    part: 'native picker field words (Android)',
    variant: 'placeholder',
    core: [
      {ref: 'DateInput/DateInput.tsx#styles.input', pseudo: '::placeholder'},
    ],
    rn: [
      'Calendar/internal/PickerTrigger.styles.ts#usePickerTriggerStyles.placeholder',
    ],
    only: ['color'],
  },
  // ── TimeInput ────────────────────────────────────────────────────────────────────────────────────────────────────
  ...typedField('TimeInput', 'TimeInput/TimeInput.tsx'),
  // ── DateTimeInput ────────────────────────────────────────────────────────────────────────────────────────────────
  ...typedField('DateTimeInput', 'DateTimeInput/DateTimeInput.tsx'),
  {
    component: 'DateTimeInput',
    part: 'segment row',
    variant: 'side by side',
    core: ['DateTimeInput/DateTimeInput.tsx#styles.row'],
    rn: ['DateTimeInput/DateTimeInput.styles.ts#useDateTimeInputStyles.row'],
    only: ['gap'],
  },
  {
    component: 'DateTimeInput',
    part: 'segment row',
    variant: 'stacked (under 400 dp)',
    core: ['DateTimeInput/DateTimeInput.tsx#styles.row'],
    rn: ['DateTimeInput/DateTimeInput.styles.ts#useDateTimeInputStyles.column'],
    only: ['gap'],
  },
  // ── DateRangeInput ───────────────────────────────────────────────────────────────────────────────────────────────
  {
    component: 'DateRangeInput',
    part: 'trigger words',
    variant: 'rest',
    core: [`${DRC}.trigger`],
    rn: [`${DRI}.words`],
    only: ['font', 'color', 'backgroundColor'],
  },
  {
    component: 'DateRangeInput',
    part: 'trigger words',
    variant: 'placeholder',
    core: [`${DRC}.trigger`, `${DRC}.triggerPlaceholder`],
    rn: [`${DRI}.words`, `${DRI}.placeholder`],
    only: ['color'],
  },
  {
    component: 'DateRangeInput',
    part: 'trigger words',
    variant: 'disabled',
    core: [`${DRC}.trigger`, `${DRC}.triggerDisabled`],
    rn: [`${DRI}.words`, `${DRI}.wordsDisabled`],
    only: ['color'],
    deliberate: {color: 'noOpacityDisabled'},
  },
  {
    component: 'DateRangeInput',
    part: 'words to calendar glyph',
    variant: 'rest',
    core: [`${W}.base`],
    rn: [`${DRI}.trigger`],
    only: ['gap'],
    fixed: {gap: '$space.s1_5'},
  },
  ...SIZES.map((size): ParityEntry => ({
    component: 'DateRangeInput',
    part: 'control height',
    variant: `size=${size}`,
    core: [`Field/inputStyles.stylex.ts#inputRowSizeStyles.${size}`],
    rn: [`${F}.boxSize.${size}`],
    only: ['height'],
  })),
  {
    component: 'DateRangeInput',
    part: 'preset list',
    variant: 'rest (stacked above the calendar)',
    core: [`${DRP}.presetSidebar`],
    rn: [`${DRI}.presets`],
    // The sheet's own content padding insets the list; the list sits above the calendar, so only the block-end rule shows.
    deliberate: {
      paddingTop: 'sheetChrome',
      paddingStart: 'sheetChrome',
      paddingEnd: 'sheetChrome',
      borderEndWidth: 'structural',
      borderEndColor: 'structural',
    },
    fixed: {
      gap: '$space.s2',
      paddingBottom: '—',
      borderBottomWidth: '—',
      borderBottomColor: '—',
    },
  },
  {
    component: 'DateRangeInput',
    part: 'preset button',
    variant: 'rest',
    core: [`${DRP}.presetButton`],
    rn: [`${DRI}.preset`, `${DRI}.presetWords`],
    deliberate: {height: 'touchHeight'},
    fixed: {
      backgroundColor: '$color.backgroundBody',
      borderColor: '$color.border',
      borderWidth: '$size.borderWidth',
      borderRadius: '$radius.full',
      paddingInline: '$space.s3',
      paddingBlock: '—',
    },
  },
  {
    component: 'DateRangeInput',
    part: 'preset button',
    variant: 'selected',
    core: [`${DRP}.presetButton`, `${DRP}.presetButtonActive`],
    rn: [
      `${DRI}.preset`,
      `${DRI}.presetSelected`,
      `${DRI}.presetWords`,
      `${DRI}.presetWordsSelected`,
    ],
    only: ['backgroundColor', 'borderColor', 'borderWidth', 'color'],
    fixed: {
      color: '$color.textAccent',
      borderColor: '$color.accent',
      borderWidth: '$size.borderWidth',
    },
  },
  {
    component: 'DateRangeInput',
    part: 'preset button',
    variant: 'disabled',
    core: [`${DRP}.presetButton`, `${DRP}.presetButtonDisabled`],
    rn: [
      `${DRI}.preset`,
      `${DRI}.presetDisabled`,
      `${DRI}.presetWords`,
      `${DRI}.presetWordsDisabled`,
    ],
    only: ['backgroundColor', 'borderColor', 'color', 'opacity'],
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      borderColor: '$color.border',
    },
  },
  // ── Calendar ─────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    component: 'Calendar',
    part: 'container',
    variant: 'on a screen',
    core: [`${CS}.calendar`],
    rn: [`${CAL}.root`, `${CAL}.standalone`],
    fixed: {padding: '—', gap: '$space.s2'},
  },
  {
    component: 'Calendar',
    part: 'container',
    variant: 'in a picker sheet (DateInput, DateTimeInput, DateRangeInput)',
    core: [`${CS}.calendar`],
    rn: [`${CAL}.root`],
    deliberate: {padding: 'sheetChrome'},
  },
  {
    component: 'Calendar',
    part: 'months',
    variant: 'numberOfMonths > 1',
    core: [`${CS}.monthsContainer`],
    rn: [`${CAL}.months`],
    only: ['gap'],
  },
  {
    component: 'Calendar',
    part: 'month grid rows',
    variant: 'rest',
    core: [`${MG}.monthGrid`],
    rn: [`${CAL}.month`],
    only: ['gap'],
    fixed: {gap: '$space.s1'},
  },
  {
    component: 'Calendar',
    part: 'header',
    variant: 'rest',
    core: [`${CS}.header`],
    rn: [`${CAL}.header`],
    deliberate: {height: 'arrowRow'},
    fixed: {gap: '$space.s1'},
  },
  {
    component: 'Calendar',
    part: 'month title',
    variant: 'rest',
    core: [`${CS}.monthYearLabel`],
    rn: [`${CAL}.title`],
    only: ['font', 'color'],
    fixed: {fontWeight: '$font.label.weight'},
  },
  {
    component: 'Calendar',
    part: 'weekday name',
    variant: 'rest',
    core: [`${MG}.dayName`],
    rn: [`${CAL}.weekdayCell`, `${CAL}.weekday`],
    equivalent: {
      height:
        'Both are size.elementMd + space.s1: core calc(), React Native size.elementMd + space.s1 as a minimum (not text-scaled; larger words grow the row).',
    },
    fixed: {paddingTop: '$space.s1', fontWeight: '$font.supporting.weight'},
  },
  {
    component: 'Calendar',
    part: 'week number',
    variant: 'hasWeekNumbers',
    core: [`${MG}.weekNumber`],
    rn: [`${CAL}.weekNumberCell`, `${CAL}.weekNumber`],
    deliberate: {height: 'touchHeight'},
  },
  {
    component: 'Calendar',
    part: 'day cell',
    variant: 'rest',
    core: [`${DC}.cell`],
    rn: [`${CAL}.cell`],
    deliberate: {height: 'touchHeight'},
  },
  {
    component: 'Calendar',
    part: 'day button',
    variant: 'rest',
    core: DAY_REST,
    rn: [`${CAL}.disc`, `${CAL}.dayText`],
    fixed: {
      paddingInline: '$space.s0_5',
      borderWidth: '$size.borderWidth',
      borderColor: 'transparent',
    },
  },
  {
    component: 'Calendar',
    part: 'day button',
    variant: 'selected (single, or a range end)',
    core: [...DAY_REST, `${DC}.daySelected`, `${DT}.daySelected`],
    rn: [
      `${CAL}.disc`,
      `${CAL}.discSelected`,
      `${CAL}.dayText`,
      `${CAL}.daySelected`,
    ],
    fixed: {
      fontWeight: '$font.weight.semibold',
      borderColor: '$color.accent',
      borderWidth: '$size.borderWidth',
    },
  },
  {
    component: 'Calendar',
    part: 'day button',
    variant: 'inside a range (not an end)',
    core: DAY_REST,
    rn: [`${CAL}.disc`, `${CAL}.dayText`],
    fixed: {backgroundColor: '$color.accent', color: '$color.onAccent'},
  },
  {
    component: 'Calendar',
    part: 'day button',
    variant: 'today',
    core: [...DAY_REST, `${DC}.dayToday`, `${DT}.dayToday`],
    rn: [`${CAL}.disc`, `${CAL}.discToday`, `${CAL}.dayText`],
    fixed: {
      boxShadow: '—',
      borderColor: '$color.accent',
      borderWidth: '$size.borderWidth',
      color: '$color.textAccent',
    },
  },
  {
    component: 'Calendar',
    part: 'day button',
    variant: 'today inside a range',
    core: [...DAY_REST, `${DC}.dayTodayInRange`, `${DT}.dayTodayInRange`],
    rn: [`${CAL}.disc`, `${CAL}.discTodayInRange`, `${CAL}.dayText`],
    fixed: {
      boxShadow: '—',
      borderColor: '$color.accent',
      borderWidth: '$size.borderWidth',
      color: '$color.textAccent',
    },
  },
  {
    // Core counts an adjacent-month day as disabled too (dayCellUtils `effectivelyDisabled`), so both dims apply.
    component: 'Calendar',
    part: 'day button',
    variant: 'outside the month',
    core: [
      ...DAY_REST,
      `${DC}.dayOutside`,
      `${DT}.dayOutside`,
      `${DC}.dayDisabled`,
      `${DT}.dayDisabled`,
    ],
    rn: [`${CAL}.disc`, `${CAL}.dayText`, `${CAL}.dayOutside`],
    only: ['color', 'opacity', 'backgroundColor'],
    deliberate: {opacity: 'noOpacityDisabled'},
  },
  {
    component: 'Calendar',
    part: 'day button',
    variant: 'disabled',
    core: [...DAY_REST, `${DC}.dayDisabled`, `${DT}.dayDisabled`],
    rn: [`${CAL}.disc`, `${CAL}.dayText`, `${CAL}.dayDisabled`],
    only: ['color', 'opacity', 'backgroundColor'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  {
    component: 'Calendar',
    part: 'range band',
    variant: 'inside a range',
    core: [`${DC}.rangeBg`, `${DT}.rangeBg`],
    rn: [`${CAL}.band`],
  },
  {
    component: 'Calendar',
    part: 'range band',
    variant: 'cap at the start (range start, week-row start, break)',
    core: [`${DC}.rangeBg`, `${DT}.rangeBg`, `${DC}.rangeBgRadiusStart`],
    rn: [`${CAL}.band`, `${CAL}.bandRoundStart`],
    fixed: {borderTopStartRadius: '—', borderBottomStartRadius: '—'},
  },
  {
    component: 'Calendar',
    part: 'range band',
    variant: 'cap at the end (range end, week-row end, break)',
    core: [`${DC}.rangeBg`, `${DT}.rangeBg`, `${DC}.rangeBgRadiusEnd`],
    rn: [`${CAL}.band`, `${CAL}.bandRoundEnd`],
    fixed: {borderTopEndRadius: '—', borderBottomEndRadius: '—'},
  },
  {
    component: 'Calendar',
    part: 'range preview band',
    variant: 'hovering the second end',
    core: [`${DC}.previewBg`, `${DT}.previewBg`],
    rn: [`${CAL}.cell`],
    only: ['backgroundColor'],
    deliberate: {backgroundColor: 'noHover'},
  },
  // ── Timestamp ────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    component: 'Timestamp',
    part: 'card rows',
    variant: 'rest',
    core: [`${TSC}.dl`],
    rn: [`${TS}.rows`, `${TS}.row`],
    only: ['gap', 'padding'],
    fixed: {rowGap: '$space.s0_5', columnGap: '$space.s1'},
  },
  {
    component: 'Timestamp',
    part: 'card row label',
    variant: 'rest',
    core: [`${TSC}.label`],
    rn: [`${TS}.label`],
    only: ['font', 'color', 'padding'],
    fixed: {color: '$color.textPrimary', fontWeight: '$font.weight.semibold'},
  },
  {
    component: 'Timestamp',
    part: 'card row value',
    variant: 'rest',
    core: [`${TSC}.value`],
    rn: [`${TS}.value`],
    only: ['font', 'color', 'padding'],
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
    },
  },
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const DATES_UNAUDITED: Readonly<Record<string, string>> = {
  Timer:
    "Layout-only: core Timer.tsx `styles.time` inherits colour, size, weight and leading from the surrounding text; React Native Timer draws its words with the library Text (the content family's Text table).",
};
