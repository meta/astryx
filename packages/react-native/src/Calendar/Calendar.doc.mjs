// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A month grid for picking a date or a date range.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- dateConstraints is web-only (an array of predicates that return a value; only void callbacks are portable today), so specific dates such as weekends cannot be disabled; min/max still bound the selection.\n- A value is one string: `YYYY-MM-DD`, or the ISO 8601 interval `start/end` in range mode (core’s DateRange object arm mixes kinds); no selection is `’’` (core: null). onChange reports a range once both ends are picked, never the half-picked start.\n- weekStartsOn takes the numbers 0–6 only; core’s day names (`’mon’`) mix kinds with them.\n- handleRef (navigateTo) is not offered: refs are web element references here and the library forwards a ref only as InputHandle, on text fields; drive the visible month with focusDate/onFocusDateChange.\n- The grid is Gregorian: a locale whose default calendar is another (th-TH-u-ca-buddhist) still gets Gregorian months and years, labelled by Intl in its language.\n- “today”, the month words, weekday names and day periods come from Intl for the locale; where the engine lacks a form, the strings catalog’s words are used (English unless an app overrides them).\n- No arrow-key grid navigation: day buttons are separate screen-reader elements (swipe through them); the month header title is a heading.\n- Not offered here: `useCalendarDays`, `useCalendarNavigation`, `visibleCalendarMonths` (web only).\n\nNative additions: swipe navigation.",
    bestPractices: [
      {
        guidance: true,
        description: "Use min and max to bound the selectable dates. Core’s dateConstraints, which disables specific dates such as weekends, is not offered here.",
      },
    ],
  },
  props: [
    {
      name: "mode",
      type: "'single' | 'range'",
      description: "mode.",
      default: "'single'",
    },
    {
      name: "value",
      type: "string",
      description: "Omit it for uncontrolled mode.",
    },
    {
      name: "defaultValue",
      type: "string",
      description: "defaultValue.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "onChange.",
    },
    {
      name: "numberOfMonths",
      type: "1 | 2",
      description: "numberOfMonths.",
      default: "1",
    },
    {
      name: "min",
      type: "string",
      description: "min.",
    },
    {
      name: "max",
      type: "string",
      description: "max.",
    },
    {
      name: "maxRangeSpan",
      type: "number",
      description: "maxRangeSpan.",
    },
    {
      name: "minRangeSpan",
      type: "number",
      description: "Pressing the start again commits a one-day range when allowed, or cancels the in-progress selection when the minimum is longer.",
    },
    {
      name: "focusDate",
      type: "string",
      description: "focusDate.",
    },
    {
      name: "onFocusDateChange",
      type: "(focusDate: string) => void",
      description: "onFocusDateChange.",
    },
    {
      name: "hasOutsideDays",
      type: "boolean",
      description: "hasOutsideDays.",
      default: "true",
    },
    {
      name: "hasWeekNumbers",
      type: "boolean",
      description: "hasWeekNumbers.",
      default: "false",
    },
    {
      name: "hasVariableRowCount",
      type: "boolean",
      description: "hasVariableRowCount.",
      default: "false",
    },
    {
      name: "weekStartsOn",
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6",
      description: "A number from 0 (Sunday) to 6 (Saturday).",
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
