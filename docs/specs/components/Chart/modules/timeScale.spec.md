---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/timeScale
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [marie-lucas]
review_triggers: [public-api, behavior, layout, accessibility]
verified_by:
  [
    packages/charts/src/Chart.test.tsx,
    packages/charts/src/ChartAxis.test.tsx,
    packages/charts/src/ChartGrid.test.tsx,
  ]
parent_component: component:Chart
references:
  [
    spec:AST-002,
    spec:AST-115,
    module:Chart/xPlacement,
    module:Chart/referenceLine,
  ]
---

# Time scale module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/layout.ts",
    "packages/charts/src/ChartAxis.tsx",
    "packages/charts/src/ChartGrid.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `Chart` accepts an optional `xScaleType: 'time'`. Without it, Chart picks the x scale as before. `ChartScale`, `xDomain`'s type and the pointer event are unchanged.                                                                                                                                                                                                                                                                         |
| Behavior                | With `xScaleType: 'time'`, the x axis is a time axis: a row's x places at its instant, so uneven gaps keep their real spacing. The domain is the earliest to the latest instant, or a finite `xDomain` in epoch milliseconds. Ticks fall on calendar boundaries in the axis timezone, and ChartAxis and ChartGrid share them. A chart with a `bar` or a categorical grid keeps the scale it has without the option and warns in development. |
| End-user impact         | People reading a time-series chart see the time between points in proportion: a one-day gap and a three-week gap take widths in that ratio, and the axis reads dates (`spec:AST-115` FR17).                                                                                                                                                                                                                                                  |
| Builder impact          | Optional. A caller whose x values are `Date` objects or epoch milliseconds passes `xScaleType="time"`. A caller with date strings converts them to `Date` objects first; Chart parses no date string.                                                                                                                                                                                                                                        |
| Compatibility/readiness | Additive: no output changes for a chart that does not pass the option. Draft; the timezone is open (OQ1).                                                                                                                                                                                                                                                                                                                                    |
| Review checks           | Reject a change to x-scale selection without the option; a time axis inferred from data; a date string parsed into an instant; a domain rounded out to tick boundaries; axis and grid ticks that differ for the same tick count; a time axis under a `bar` or a categorical grid; a widened `ChartScale`; ticks or labels computed in different timezones.                                                                                   |
| Governing rules         | DEC-1 to DEC-6; `module:Chart/xPlacement` FR1 (x conversion); `spec:AST-115` FR13, FR15 and FR17 (tick text); `module:Chart/referenceLine` FR2 (reference placement); `spec:AST-002` DEC-1 and FR15. Context, not basis: `component:Chart` (draft).                                                                                                                                                                                          |

This table is a review projection; the body below is authoritative.

## Intent

Most charts over time plot `Date` values on x. A time axis places each row at
its instant, so the gaps between rows read in proportion and the axis ticks
fall on days, months and years. A caller who wants evenly spaced periods
instead, such as one bar per month, keeps the band axis. Chart cannot tell the
two apart from the data, so the caller chooses the time axis.

This record contracts the `xScaleType` option, when the time axis applies, its
domain, its tick instants, the timezone of those ticks, and what the time axis
is to the other readers of the x scale. Tick text is `spec:AST-115`'s; x
conversion is `module:Chart/xPlacement`'s.

## Compatibility and migration

- Released default preserved: `yes`. A chart without `xScaleType` keeps its x
  scale and output.
- Compatibility class: additive optional prop.
- Migration decision: DEC-1. A caller who wants proportional time spacing for
  `Date` x values passes `xScaleType="time"`.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `xScaleType` option and when Chart builds a time x scale (FR1, FR6).
- The time domain (FR3), its tick instants (FR4) and their timezone (FR5).
- What the time x scale is to every reader of the chart's x scale (FR7), and
  the tick value a `formatTick` receives on a time axis (FR8).

**Does not own / non-goals**

- Aggregate scale protocol, x-scale selection without `xScaleType`, render
  order and the explicit-domain concept — owned by `component:Chart`.
- How a raw x converts to a position — owned by `module:Chart/xPlacement` FR1.
- Tick text — owned by `spec:AST-115` (FR13, FR15 and FR17).
- Tooltip and data-table text for x values — owned by `spec:AST-115` FR9.
- Where a reference line places — owned by `module:Chart/referenceLine` FR2.
- Bars with a width on a continuous time axis, a UTC-or-local choice for the
  caller, `Date` ends in `xDomain`, and parsing date strings — uncontracted.

## Public API and concepts

| Concept       | Closed values or states                             | Meaning                                                                                    | Default                               | Owner                    | Stability    |
| ------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------- | ------------------------ | ------------ |
| `xScaleType`  | `'time'`, or absent                                 | `'time'` asks for a time x axis; absent keeps Chart's existing x-scale selection           | absent                                | `module:Chart/timeScale` | experimental |
| time axis     | a continuous x scale over epoch milliseconds        | the x scale Chart builds for `xScaleType: 'time'` (FR1)                                    | —                                     | `module:Chart/timeScale` | experimental |
| axis timezone | **choice point (OQ1)**: the viewer's local timezone | the timezone in which tick boundaries fall (FR5) and tick text reads (`spec:AST-115` FR17) | the viewer's local timezone (DEC-3)   | `module:Chart/timeScale` | experimental |
| tick step     | a unit and a count from the closed list in FR4      | the calendar distance between two neighbouring ticks                                       | chosen from the domain and tick count | `module:Chart/timeScale` | experimental |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Basis                                     | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------ |
| FR1 | With `xScaleType: 'time'`, Chart MUST build a time x axis, except as FR6 says. Without `xScaleType`, Chart MUST select the x scale as it does without this module: a `Date` x without a finite `xDomain` stays on a band scale. Chart never infers a time axis from the data.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-1                                     | human decision     |
| FR2 | On a time axis, each row's x MUST convert to a position by `module:Chart/xPlacement` FR1, with the result read as epoch milliseconds. So a `Date` with a finite time places at its instant and a finite number places at that many milliseconds; a missing x, an invalid `Date`, and a date string such as an ISO 8601 date give no position, because they convert to no finite number. Chart parses no date string. The distance between two positioned rows is proportional to the time between them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-2; `module:Chart/xPlacement` FR1      | human decision     |
| FR3 | The time domain MUST be: a finite `xDomain`, read as epoch milliseconds and used as given, also when its ends are equal or descending (a descending domain puts later instants on the left); otherwise the earliest to the latest positioned instant, joined with the x values series ask an automatic x range to include, such as a reference line's numeric `x`. The automatic domain is not rounded out to tick boundaries. When every positioned instant is the same instant t, the domain is t minus 12 hours to t plus 12 hours. When no row and no series value has an instant, the axis has no domain: no row and no numeric reference value has an x position, and the axis and grid draw no x ticks. A non-finite `xDomain` end falls back to the automatic domain. The pixel range is inset by the widest series overhang, as on a linear x axis.                                                                                                                                                                                           | DEC-5; `component:Chart` explicit domains | human decision     |
| FR4 | Tick instants MUST be the instants inside the domain, ends included, that fall on the boundaries of one tick step. The steps are 1, 5, 15 and 30 seconds; 1, 5, 15 and 30 minutes; 1, 3, 6 and 12 hours; 1 and 2 days; 1 week; 1 and 3 months; above that, 1, 2 or 5 times a power of ten years; below a second, 1, 2 or 5 times a power of ten milliseconds. Chart picks the listed step nearest, by ratio, to the domain's length divided by the tick count. A step's boundaries are its multiples counted from the start of the next larger unit: 15-minute steps fall at :00, :15, :30 and :45; 6-hour steps at 00:00, 06:00, 12:00 and 18:00; 2-day steps on days 1, 3, 5 and so on of each month; week steps on Mondays at 00:00; 3-month steps on the first days of January, April, July and October; year steps on 1 January of years divisible by the step. ChartAxis and ChartGrid MUST draw the same tick instants for the same domain and tick count. A tick count of 0 draws no ticks; the existing sanitizing of the tick count applies. | DEC-5                                     | human decision     |
| FR5 | Tick boundaries MUST fall in the axis timezone (DEC-3), and the default tick text reads in the same timezone (`spec:AST-115` FR17).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | DEC-3                                     | human decision     |
| FR6 | When `xScaleType: 'time'` is set and the chart has a built-in `bar` series or a series that declares a categorical y (`layout.yBandKey`, such as `heatmapGL`), Chart MUST build the x scale it builds without `xScaleType` and warn once per mounted chart in development; a production build does not warn. FR6 limit: a custom series has no way to declare that it needs a band x scale, so on a time axis it receives the time scale.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-4; `spec:AST-002` FR15                | human decision     |
| FR7 | On a time axis, the chart's x scale MUST be a linear scale over epoch milliseconds: `useChart().xScale` and each series context's `xScale` map milliseconds to pixels, `invert` returns milliseconds, and `isBandScale` returns false. `ChartScale` is unchanged. Every reader that tells a linear scale from a band scale treats the time axis as linear: `module:Chart/xPlacement` FR1, `module:Chart/referenceLine` FR2, which places a finite number as epoch milliseconds and gives a string no position, and the point pick. FR7 limit: a caller's own chart child that calls `xScale.ticks()` gets linear-millisecond ticks, not the calendar ticks of FR4.                                                                                                                                                                                                                                                                                                                                                                                     | DEC-6                                     | human decision     |
| FR8 | On a time axis, ChartAxis MUST call `formatTick` with each tick instant as a `Date`. A string result shows as given, and `null` or `undefined` shows the default text (`spec:AST-115` FR15, FR17).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `spec:AST-115` FR15                       | human decision     |

### Transformation and precedence order

- **ORD1 — Scale.** `xScaleType` absent → existing selection. `xScaleType: 'time'` and a built-in `bar` or categorical grid → existing selection plus a development warning (FR6). Otherwise → time axis.
- **ORD2 — Domain.** A finite `xDomain` → used as given. Otherwise → positioned instants joined with series x hints → a single instant widens to 24 hours → no instant gives no domain (FR3).
- **ORD3 — Ticks.** Domain and tick count → step (FR4) → boundaries in the axis timezone (FR5) → the same instants for ChartAxis and ChartGrid → ChartAxis text (`spec:AST-115` FR17) and thinning.

### Performance and resources

- **PR1 — Derived ticks.** Tick instants are derived during render from the domain and tick count, with no listener, timer or observer.

## Accessibility contract

- **AR1 — Data alternative unchanged.** The time axis changes no text of the
  hidden data table or the tooltip; x values there read as `spec:AST-115` FR9
  and a caller's `formatXValue` say.

## Design relationships

| Anatomy or state | Design requirement                                                      | Representation authority | Module contract |
| ---------------- | ----------------------------------------------------------------------- | ------------------------ | --------------- |
| time ticks       | no design rule; ticks fall on calendar boundaries in proportion to time | unsettled                | FR4             |

## Parent and system relationships

- `component:Chart` owns the scale set, x-scale selection without
  `xScaleType`, render order and the pointer; this record owns only the time
  axis.
- `module:Chart/xPlacement` FR1 converts each x; on a time axis its result is
  epoch milliseconds (FR2).
- `spec:AST-115` FR17 owns the default tick text on a time axis; FR9 keeps the
  tooltip and table text.
- `module:Chart/referenceLine` FR2 places a reference on the time axis as on a
  linear axis (FR7).

## Verification map

| Contract | Verification                                                                                          | Representative states                                                                                                                      | Mutation or failure expectation                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| FR1      | `Chart.test.tsx` layout cases                                                                         | `Date` x with and without `xScaleType`; with and without a finite `xDomain`                                                                | a time axis without the option, or a band axis with it and no band-only mark, fails                       |
| FR2      | `Chart.test.tsx` layout cases; expected pixels from independent millisecond arithmetic                | rows 1 day and 22 days apart; epoch numbers; an invalid `Date`; an ISO 8601 date string; null x                                            | evenly spaced rows, a parsed date string, or a placed invalid `Date` fails                                |
| FR3      | `Chart.test.tsx` layout cases                                                                         | data extent; finite ascending, equal and descending `xDomain`; a non-finite end; one instant; no instant; a reference line beyond the data | a rounded domain, an ignored `xDomain`, a collapsed single-instant domain, or ticks with no instant fails |
| FR4      | `ChartAxis.test.tsx` and `ChartGrid.test.tsx`; expected instants from independent calendar arithmetic | spans of seconds, minutes, hours, days, weeks, months, years and below a second; tick counts 0, 5 and 10                                   | an instant off a step boundary, a step outside the list, or axis and grid instants that differ fails      |
| FR5      | `ChartAxis.test.tsx` under two process timezones                                                      | a month-start tick at a timezone with a negative offset                                                                                    | a boundary or label computed in another timezone fails                                                    |
| FR6      | `Chart.test.tsx`                                                                                      | `bar` with `xScaleType: 'time'`; a `heatmapGL` grid; development and production builds                                                     | a time axis under a bar, a missing development warning, or a production warning fails                     |
| FR7      | `Chart.test.tsx`; type test                                                                           | `useChart().xScale` on a time axis; a numeric and a string reference line                                                                  | a scale that is not linear over milliseconds, a widened `ChartScale`, or a placed string reference fails  |
| FR8      | `ChartAxis.test.tsx`                                                                                  | a `formatTick` that records its argument                                                                                                   | a tick passed as a number fails                                                                           |

## Decision log

### DEC-1 — The caller opts in to a time axis

**Reference:** `module:Chart/timeScale/DEC-1`
**Decider:** `<pending>`

Two charts with the same `Date` rows can need different axes: a monthly bar
chart wants one even band per month, and a sensor series wants the real time
between readings. Only the caller knows which (`spec:AST-002` DEC-1). So the
time axis is an explicit option, and a chart that does not ask for it keeps
its axis.

Rejected: inferring a time axis from `Date` values, because it changes every existing `Date`-x chart without a caller choice.

### DEC-2 — A time axis places `Date` values and epoch numbers only

**Reference:** `module:Chart/timeScale/DEC-2`
**Decider:** `<pending>`

The time axis reuses the x conversion every continuous axis uses, so a `Date`
and an epoch number place, and missing values match the point pick. Chart does
not parse date strings: JavaScript reads a date-only string as UTC and a
date-time string without an offset as local time, so the same column could
shift by a day.

Rejected: parsing ISO 8601 strings on a time axis.

### DEC-3 — Tick boundaries fall in the viewer's local timezone

**Reference:** `module:Chart/timeScale/DEC-3`
**Decider:** `<pending>`

The built-in `shortDate` and `monthYear` formatters, and the date fields of
Core's plain dates, read local time. Ticks in the same timezone keep a tick on
the first of a month labelled with that day, also when the caller formats x
values with those formatters. Chart draws no SVG before it measures its width,
so a server render produces no tick to disagree with the client. This
decision is the open choice in OQ1.

### DEC-4 — Bars and categorical grids keep their band axis

**Reference:** `module:Chart/timeScale/DEC-4`
**Decider:** `<pending>`

A `bar` draws only on a band scale, and a categorical grid tiles bands on both
axes. With `xScaleType: 'time'` they would draw nothing, so Chart keeps the
scale they need and says so in development. The type system cannot reject the
combination, because series are a runtime array, so the record defines it
(`spec:AST-002` FR15).

Rejected: bars with a computed width on a continuous time axis, because uneven gaps need a bar-width rule.
Rejected: a public layout field that declares a band requirement.

### DEC-5 — The domain fits the data and ticks fall on calendar steps

**Reference:** `module:Chart/timeScale/DEC-5`
**Decider:** `<pending>`

Rounding a time domain out to tick boundaries can add up to a whole step of
empty plot, such as a blank month, so the automatic domain ends at the first
and last instants. Ticks fall on a fixed list of calendar steps so that
neighbouring ticks are an even calendar distance apart and readers can count
them; weeks start on Monday, as ISO 8601 weeks do.

Rejected: rounding the domain to tick boundaries.

### DEC-6 — The time axis is a linear scale over milliseconds

**Reference:** `module:Chart/timeScale/DEC-6`
**Decider:** `<pending>`

A time scale places instants exactly as a linear scale over epoch
milliseconds does. Keeping that scale type leaves `ChartScale`, the series
context and the pointer event unchanged for every mark and caller, so only
ChartAxis and ChartGrid need to know the axis is a time axis.

Rejected: adding a time scale type to the exported `ChartScale` union, which every reader that narrows the union would have to handle.

## Open questions

- **OQ1 — Axis timezone** (`human-api`). Ticks and their default text fall in
  either (a) the viewer's local timezone: a tick on the first of a month
  matches `shortDate` and `monthYear`, but two viewers in different timezones
  can see different ticks for the same data, and a repeated wall-clock hour
  can read twice; or (b) UTC: every viewer sees the same ticks, but a caller
  whose `Date` values are local midnights sees them between UTC day ticks
  west of UTC, and the built-in date formatters still read local time.

## Content boundary

This record does not duplicate consumer signatures or examples, x conversion,
tick text, tooltip and table text, reference-line placement, current audit
results or implementation steps. It links to their canonical owners.
