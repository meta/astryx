// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Calendar (rn-library.md section 4; authored by A §1.2: upstream has no components/Calendar.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Calendar',
  /** The calendar root view (month header + day grid); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  webOnly: {
    calendar: 'non-Gregorian calendars: the grid draws Gregorian months',
  },
  typeOverrides: {
    /** core's `ISODateString | DateRange | null` mixes kinds. One string carries both modes: `YYYY-MM-DD` in single mode, the ISO 8601 interval `YYYY-MM-DD/YYYY-MM-DD` in range mode; `''` is no selection. */
    value: 'string',
    /** core's `ISODateString | DateRange` mixes kinds; the same string forms as `value`. */
    defaultValue: 'string',
    /** core documents `Function`; the callback gets the new value in `value`’s string form. */
    onChange: '(value: string) => void',
    /** `ISODateString` is a template-literal string type no portable record can declare. */
    min: 'string',
    max: 'string',
    focusDate: 'string',
    onFocusDateChange: '(focusDate: string) => void',
    /** core's `0 … 6 | 'sun' … 'sat'` mixes kinds; the numeric arm (0 = Sunday) is kept. */
    weekStartsOn: '0 | 1 | 2 | 3 | 4 | 5 | 6',
  },
  divergesFromUpstream: {
    dayMarks:
      'Core Calendar draws no per-day indicator; a month view of a calendar app marks the days that have events',
    hasSwipeNavigation:
      "Core Calendar moves months by its arrows only; a phone calendar's month view also follows a horizontal swipe",
    backGesture:
      'Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component',
  },
  libraryProps: {
    dayMarks: {
      type: {
        kind: 'array',
        of: {
          kind: 'record',
          fields: {
            date: {type: {kind: 'string'}, doc: 'ISO date (YYYY-MM-DD).'},
            count: {
              type: {kind: 'number'},
              doc: 'How many items fall on the day (events); 0 draws nothing.',
            },
          },
        },
      },
      optional: true,
      doc: "Days that carry items (a calendar's events): each listed day of the shown month draws up to three dots under its disc, in the secondary ink, and its spoken name adds the count ('3 events', strings.calendarDayMarks).",
    },
    hasSwipeNavigation: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'A horizontal swipe on the day grid moves to the next or previous month (toward the reading direction: mirrored under RTL), within min/max, as the arrows do. The grid registers as a gesture owner of left and right drags, so a navigator above it defers them. Default false.',
    },
    backGesture: {
      type: {kind: 'enum', values: ['always', 'atLeadingEdge', 'never']},
      optional: true,
      doc: "When the back gesture may begin on a drag that starts on the day grid (with hasSwipeNavigation). Unset: the month swipe keeps its horizontal drags (the content-wide back swipe yields to it). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other way still changes month); 'never' keeps both directions. Under every value the leading screen-edge strip still goes back on iOS.",
    },
  },
};
