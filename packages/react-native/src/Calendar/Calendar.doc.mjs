// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Calendar",
  displayName: "Calendar",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "calendar",
    "datepicker",
    "date picker",
    "rangepicker",
    "date range",
    "monthview",
    "daypicker",
  ],
  usage: {
    description: "Calendar lets the user pick a date or date range from a month grid. Use it in booking flows, scheduling UIs, date filters, or anywhere the user needs to see surrounding dates for context.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- dateConstraints is web-only (an array of predicates that return a value; only void callbacks are portable today), so specific dates such as weekends cannot be disabled; min/max still bound the selection.\n- A value is one string: `YYYY-MM-DD`, or the ISO 8601 interval `start/end` in range mode (core’s DateRange object arm mixes kinds); no selection is `’’` (core: null). onChange reports a range once both ends are picked, never the half-picked start.\n- weekStartsOn takes the numbers 0–6 only; core’s day names (`’mon’`) mix kinds with them.\n- handleRef (navigateTo) is not offered: refs are web element references here and the library forwards a ref only as InputHandle, on text fields; drive the visible month with focusDate/onFocusDateChange.\n- The grid is Gregorian: a locale whose default calendar is another (th-TH-u-ca-buddhist) still gets Gregorian months and years, labelled by Intl in its language.\n- “today”, the month words, weekday names and day periods come from Intl for the locale; where the engine lacks a form, the strings catalog’s words are used (English unless an app overrides them).\n- No arrow-key grid navigation: day buttons are separate screen-reader elements (swipe through them); the month header title is a heading.\n\nNative additions: swipe navigation.",
    bestPractices: [
      {
        guidance: true,
        description: "Set min and max dates to limit selection to a valid window, like only future dates for a booking or the current quarter for a report.",
      },
      {
        guidance: true,
        description: "Use range mode when the user needs to pick a start and end date, like a trip or a time-off request.",
      },
      {
        guidance: true,
        description: "Use min and max to bound the selectable dates. Core’s dateConstraints, which disables specific dates such as weekends, is not offered here.",
      },
      {
        guidance: true,
        description: "Show two months side by side when the user frequently selects dates that span a month boundary.",
      },
      {
        guidance: true,
        description: "To show another calendar system, pass the same calendar to both and feed visibleCalendarMonths into useCalendarDays. The hooks default to gregory and never read the InternationalizationProvider calendar.",
      },
      {
        guidance: false,
        description: "Use a calendar for dates far in the past or future like a birth date. A text input is faster for open-ended entry.",
      },
      {
        guidance: false,
        description: "Disable large blocks of dates without context. The user should understand why dates are unavailable.",
      },
    ],
  },
  props: [
    {
      name: "mode",
      type: "'single' | 'range'",
      description: "Selection mode.",
      default: "'single'",
    },
    {
      name: "value",
      type: "string",
      description: "Controlled selected value. Use null for no selection; omit value or pass undefined for uncontrolled mode.",
    },
    {
      name: "defaultValue",
      type: "string",
      description: "Uncontrolled default value.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Selection callback.",
    },
    {
      name: "numberOfMonths",
      type: "1 | 2",
      description: "Number of months to display.",
      default: "1",
    },
    {
      name: "min",
      type: "string",
      description: "Minimum selectable date.",
    },
    {
      name: "max",
      type: "string",
      description: "Maximum selectable date.",
    },
    {
      name: "maxRangeSpan",
      type: "number",
      description: "Range mode: max days a range may span, both endpoints counted (7 = a 7-day window). Caps the window from the picked start; before a start is picked every day stays selectable.",
    },
    {
      name: "minRangeSpan",
      type: "number",
      description: "Range mode: min days a range must span, both endpoints counted (2 forbids a single-day range). Pressing the start again commits a one-day range when allowed, or cancels the in-progress selection when the minimum is longer. Default 1.",
    },
    {
      name: "focusDate",
      type: "string",
      description: "Controlled visible month. Unset, the calendar opens on the selected date, else on today clamped into the min/max window.",
    },
    {
      name: "onFocusDateChange",
      type: "(focusDate: string) => void",
      description: "Navigation callback.",
    },
    {
      name: "hasOutsideDays",
      type: "boolean",
      description: "Show days from adjacent months.",
      default: "true",
    },
    {
      name: "hasWeekNumbers",
      type: "boolean",
      description: "Show ISO 8601 week numbers. They are ISO 8601 week numbers in every calendar system.",
      default: "false",
    },
    {
      name: "hasVariableRowCount",
      type: "boolean",
      description: "Give each month only the rows it needs. The default fixed 6-row grid keeps the same height from month to month; a variable row count trades that fixed height for a more compact grid.",
      default: "false",
    },
    {
      name: "weekStartsOn",
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6",
      description: "First day of week. Accepts a number (0=Sunday) or a three-letter day name (e.g. \"mon\").",
      default: "0",
    },
    {
      name: "dayMarks",
      type: "ReadonlyArray<{date: string; count: number}>",
      description: "Days that carry items (a calendar's events): each listed day of the shown month draws up to three dots under its disc, in the secondary ink, and its spoken name adds the count ('3 events', strings.calendarDayMarks).",
    },
    {
      name: "hasSwipeNavigation",
      type: "boolean",
      description: "A horizontal swipe on the day grid moves to the next or previous month (toward the reading direction: mirrored under RTL), within min/max, as the arrows do. The grid registers as a gesture owner of left and right drags, so a navigator above it defers them. Default false.",
    },
    {
      name: "backGesture",
      type: "'always' | 'atLeadingEdge' | 'never'",
      description: "When the back gesture may begin on a drag that starts on the day grid (with hasSwipeNavigation). Unset: the month swipe keeps its horizontal drags (the content-wide back swipe yields to it). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other way still changes month); 'never' keeps both directions. Under every value the leading screen-edge strip still goes back on iOS.",
    },
  ],
  examples: [
    {
      label: "Single date",
      code: `
import {Calendar} from '@astryxdesign/react-native';

<Calendar value="2026-03-21" />
`,
    },
    {
      label: "Date range",
      code: `
import {Calendar} from '@astryxdesign/react-native';

<Calendar mode="range" value="2026-03-09/2026-03-13" />
`,
    },
    {
      label: "Two months",
      code: `
import {Calendar} from '@astryxdesign/react-native';

<Calendar
  mode="range"
  numberOfMonths={2}
  value="2026-03-28/2026-04-03"
/>
`,
    },
    {
      label: "Bounded window",
      code: `
import {Calendar} from '@astryxdesign/react-native';

<Calendar value="2026-03-18" min="2026-03-10" max="2026-04-20" />
`,
    },
    {
      label: "Range between 2 and 7 days",
      code: `
import {Calendar} from '@astryxdesign/react-native';

<Calendar
  mode="range"
  minRangeSpan={2}
  maxRangeSpan={7}
  value="2026-03-16/2026-03-19"
/>
`,
    },
    {
      label: "Controlled visible month",
      code: `
import {Calendar} from '@astryxdesign/react-native';

<Calendar value="2026-03-21" focusDate="2026-05-01" />
`,
    },
  ],
};
