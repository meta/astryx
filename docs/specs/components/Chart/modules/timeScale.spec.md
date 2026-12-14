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
    "packages/charts/src/Chart.tsx",
    "packages/charts/src/layout.ts",
    "packages/charts/src/ChartAxis.tsx",
    "packages/charts/src/ChartGrid.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `Chart` accepts an optional `xScaleType: 'time'` and, for a time axis, an optional `xTimezoneID: 'local' \| 'UTC'` (default `'local'`). Without `xScaleType`, Chart picks the x scale as before. The types of `ChartScale`, `xDomain`, the series context and the pointer event are unchanged; on a chart that passes `xScaleType`, their values follow the time axis and `formatTick` receives `Date` values.                                                                                                                                                 |
| Behavior                | With `xScaleType: 'time'`, the x axis is a time axis: a row's x converts as on every continuous axis and reads as epoch milliseconds, so uneven gaps keep their real spacing. The domain is the earliest to the latest instant, or a finite `xDomain` in epoch milliseconds. ChartAxis and ChartGrid share one list of calendar-step ticks in the axis timezone: the viewer's local timezone, or UTC with `xTimezoneID: 'UTC'`. A `bar` or a categorical grid draws nothing on a time axis and warns in development.                                           |
| End-user impact         | People reading a time-series chart see the time between points in proportion: a one-day gap and a three-week gap take widths in that ratio, and the axis reads dates (`spec:AST-115` FR17).                                                                                                                                                                                                                                                                                                                                                                    |
| Builder impact          | Optional. A caller whose x values are `Date` objects or epoch milliseconds passes `xScaleType="time"`, and `xTimezoneID="UTC"` for ticks in UTC. Chart parses no date string, so a caller with date strings converts them to `Date` objects. The tooltip and table x text keep the caller's `formatXValue`: the built-in `shortDate` and `monthYear` read local time, so a caller with UTC ticks who wants the tooltip to match formats x in UTC. Bars over time use the band axis, which Chart selects for `Date` x without the option and without `xDomain`. |
| Compatibility/readiness | Additive: no output changes for a chart that does not pass the options. Draft.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Review checks           | Reject a change to x-scale selection without the option; a time axis inferred from data; a date string parsed into an instant; a placed value outside the `Date` range; a domain rounded out to tick boundaries; axis and grid ticks generated separately; a silent switch away from the requested time axis; a widened `ChartScale`; ticks or labels computed in different timezones; a timezone other than the viewer's or UTC; a changed `shortDate` or `monthYear`.                                                                                        |
| Governing rules         | DEC-1 to DEC-6; `module:Chart/xPlacement` FR1 (x conversion); `spec:AST-115` FR13, FR15 and FR17 (tick text); `module:Chart/referenceLine` FR2 (reference placement); `spec:AST-002` DEC-1 and FR15. Context, not basis: `component:Chart` (draft).                                                                                                                                                                                                                                                                                                            |

This table is a review projection; the body below is authoritative.

## Intent

A time-series chart plots instants on x. A time axis places each row at its
instant, so the gaps between rows read in proportion and the axis ticks fall
on days, months and years. A caller who wants evenly spaced periods instead,
such as one bar per month, keeps the band axis. Chart cannot tell the two
apart from the data, so the caller chooses the time axis.

This record contracts the `xScaleType` option, when the time axis applies,
which values it places, its domain, its tick instants, the timezone of those
ticks, and what the time axis is to the other readers of the x scale. Tick
text is `spec:AST-115`'s; x conversion is `module:Chart/xPlacement`'s.

## Compatibility and migration

- Released default preserved: `yes`. A chart without `xScaleType` keeps its x
  scale and output.
- Compatibility class: additive optional prop.
- Migration decision: DEC-1. A caller who wants proportional time spacing for
  `Date` x values passes `xScaleType="time"`.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `xScaleType` option and when Chart builds a time x axis (FR1).
- Which converted values place on a time axis (FR2), the time domain (FR3),
  its tick instants (FR4), and the `xTimezoneID` option and the timezone of
  the ticks (FR5).
- What series that need a band scale do on a time axis (FR6).
- What the time axis is to every reader of the chart's x scale (FR7), and the
  tick value a `formatTick` receives on a time axis (FR8).

**Does not own / non-goals**

- Aggregate scale protocol, x-scale selection without `xScaleType`, render
  order and the explicit-domain concept — owned by `component:Chart`.
- How a raw x converts to a number — owned by `module:Chart/xPlacement` FR1.
- Tick text — owned by `spec:AST-115` (FR13, FR15 and FR17).
- Tooltip and data-table text for x values — owned by `spec:AST-115` FR9.
- Where a reference line places — owned by `module:Chart/referenceLine` FR2.
- The timezone of the built-in date formatters (`shortDate` and `monthYear`
  read local time) — owned by `spec:AST-115`.
- Bars with a width on a continuous time axis, a named IANA timezone,
  `Date` ends in `xDomain`, and parsing date strings — uncontracted.

## Public API and concepts

| Concept       | Closed values or states                            | Meaning                                                                                  | Default                               | Owner                    | Stability    |
| ------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------ | ------------ |
| `xScaleType`  | `'time'`, or absent                                | `'time'` asks for a time x axis; absent keeps Chart's existing x-scale selection         | absent                                | `module:Chart/timeScale` | experimental |
| time axis     | a linear scale over epoch milliseconds             | the x scale Chart builds for `xScaleType: 'time'` (FR1, FR7)                             | —                                     | `module:Chart/timeScale` | experimental |
| Date range    | −8,640,000,000,000,000 to 8,640,000,000,000,000 ms | the instants a JavaScript `Date` can hold; a time axis places and ticks only inside it   | —                                     | `module:Chart/timeScale` | experimental |
| `xTimezoneID` | `'local'`, `'UTC'`, or absent                      | the axis timezone of a time axis; absent means `'local'`                                 | `'local'`                             | `module:Chart/timeScale` | experimental |
| axis timezone | the viewer's local timezone, or UTC                | the timezone of tick boundaries (FR5) and of the default tick text (`spec:AST-115` FR17) | the viewer's local timezone (DEC-3)   | `module:Chart/timeScale` | experimental |
| tick step     | a unit and a count from the closed list in FR4     | the calendar distance between two neighbouring generated ticks                           | chosen from the domain and tick count | `module:Chart/timeScale` | experimental |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Basis                                     | Draft review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------ |
| FR1 | With `xScaleType: 'time'`, Chart MUST build a time x axis. Without `xScaleType`, Chart MUST select the x scale as it does without this module: a `Date` x without a finite `xDomain` stays on a band scale. Chart never infers a time axis from the data.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | DEC-1                                     | human decision     |
| FR2 | On a time axis, a row's x MUST convert with `module:Chart/xPlacement` FR1, the conversion of every continuous axis, and the result reads as epoch milliseconds. Chart parses no date: a `Date` with a finite time places at its instant and a finite number at that many milliseconds. The conversion also places values that are not dates as it does on a linear axis: a numeric string such as `'2024'` places 2,024 ms after the epoch, a boxed number at its value, `[4]` at 4 ms and `[]` at 0 ms. A full ISO 8601 date string converts to no finite number and has no position, as do a missing x and an invalid `Date`. A conversion that throws, such as for a `Symbol`, throws out of the chart's render. A converted value outside the Date range has no position on a time axis; a linear axis keeps `module:Chart/xPlacement` FR1. The distance between two positioned rows is proportional to the milliseconds between them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-2; `module:Chart/xPlacement` FR1      | human decision     |
| FR3 | The time domain MUST be a finite `xDomain` whose two ends lie inside the Date range, read as epoch milliseconds and used as given: ascending, descending (later instants on the left) or equal (every instant at the middle of the plot). An `xDomain` with an end that is not finite or lies outside the Date range is ignored. Otherwise the domain runs from the earliest to the latest positioned instant, joined with the x values inside the Date range that series ask an automatic x range to include, such as a reference line's numeric `x`; it is not rounded out to tick boundaries. When that automatic extent is a single instant t, the domain is t − 43,200,000 ms to t + 43,200,000 ms, each end clamped to the Date range. When there is no such instant, the axis has no domain: no row and no numeric reference value has an x position, and the axis and grid draw no x ticks. The pixel range is inset by the widest series overhang, as on a linear x axis; in a zero-width plot every instant maps to the plot's left edge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | DEC-5; `component:Chart` explicit domains | human decision     |
| FR4 | Chart MUST generate one list of tick instants for the domain, the axis timezone and the tick count, and ChartAxis and ChartGrid MUST use that same generated list: the grid draws a line at every generated instant, and ChartAxis then thins and truncates its labels. The tick count is sanitized as it is today: a negative or non-finite count becomes 5, a fraction rounds down, a count above 1,000 becomes 1,000, and 0 generates no ticks. The list holds every instant in the domain, ends included, on a boundary of one step from this closed list: 1, 5, 15 and 30 seconds; 1, 5, 15 and 30 minutes; 1, 3, 6 and 12 hours; 1 and 2 days; 1 week; 1 and 3 months; for longer spans, 1, 2 or 5 times a power of ten years; for shorter spans, 1, 2 or 5 times a power of ten milliseconds, never less than 1 ms. A step's boundaries are its multiples counted from the start of the next larger unit, on the wall clock of the axis timezone: 15-minute steps fall at :00, :15, :30 and :45; 6-hour steps at 00:00, 06:00, 12:00 and 18:00; 2-day steps on days 1, 3, 5 and so on of each month, so a step restarts on the first; week steps on Mondays at 00:00; month steps on the first day of each month and 3-month steps on the first days of January, April, July and October; year steps on 1 January of years divisible by the step. A boundary that the timezone skips moves to the first instant after the skipped time, a boundary that it repeats has a tick at each of its instants, and the list holds each instant once. Chart picks the step from the domain's length and the tick count so that about that many ticks fall in the domain; the same domain, timezone and tick count always give the same step and instants. An equal domain stays exact, ends not rounded: it has one tick, on the 1 ms step, when the tick count is positive and its instant is a whole number of milliseconds inside the Date range, and no tick otherwise, so `[1.1, 1.1]` has none. The y axis keeps its numeric ticks. | DEC-5                                     | human decision     |
| FR5 | Tick boundaries MUST fall in the axis timezone (DEC-3), and the default tick text reads in the same timezone (`spec:AST-115` FR17). The axis timezone is the viewer's local timezone when `xTimezoneID` is absent or `'local'`, and UTC when it is `'UTC'`. UTC repeats and skips no wall-clock time, so no tick boundary moves or repeats in it. Without `xScaleType: 'time'`, a supplied `xTimezoneID`, `'local'` or `'UTC'`, changes nothing, and Chart warns once per mounted chart in development; a production build does not warn, and an omitted `xTimezoneID` never warns. `shortDate`, `monthYear`, the tooltip and the table read as they do without the option.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-3                                     | human decision     |
| FR6 | A time axis requested with `xScaleType: 'time'` MUST stay a time axis whatever its series are. A built-in `bar` series, and a series that declares a categorical y (`layout.yBandKey`, such as `heatmapGL`), draw nothing on it, and Chart warns once per mounted chart in development, naming each such series type; a production build does not warn. FR6 limit: bars and categorical grids do not draw on a time axis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | DEC-4; `spec:AST-002` FR15                | human decision     |
| FR7 | On a time axis, the chart's x scale MUST be a linear scale over epoch milliseconds, so the types of `ChartScale`, `useChart().xScale`, each series context's `xScale` and the pointer event are unchanged. On a chart that passes `xScaleType: 'time'`, their values follow FR2 to FR4: positions follow elapsed time, `invert` returns milliseconds, `isBandScale` returns false, and `formatTick` receives `Date` values (FR8). Every reader that tells a linear scale from a band scale treats the time axis as linear: `module:Chart/xPlacement` FR1, `module:Chart/referenceLine` FR2, which places a finite number as epoch milliseconds and gives a string no position, and the point pick. FR7 limit: a caller's own chart child that calls `xScale.ticks()` gets linear-millisecond ticks, not the calendar ticks of FR4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | DEC-6                                     | human decision     |
| FR8 | On a time axis, ChartAxis MUST call `formatTick` once for each generated tick, with the tick instant as a `Date`. A string result shows as given, and `null` or `undefined` shows the default text (`spec:AST-115` FR15, FR17).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `spec:AST-115` FR15                       | human decision     |

### Transformation and precedence order

- **ORD1 — Scale.** `xScaleType` absent → existing selection, and a set `xTimezoneID` only warns in development. `xScaleType: 'time'` → time axis in the `xTimezoneID` timezone, also with bars or a categorical grid (FR6).
- **ORD2 — Domain.** A finite `xDomain` inside the Date range → used as given. Otherwise → positioned instants joined with series x hints → a single instant widens by 43,200,000 ms each way → no instant gives no domain (FR3).
- **ORD3 — Ticks.** Domain, axis timezone and sanitized tick count → one generated list (FR4, FR5) → ChartGrid draws every instant; ChartAxis formats each once, thins, then applies `spec:AST-115` FR17 context and truncation.

### Performance and resources

- **PR1 — Derived ticks.** Tick instants are derived during render from the domain, the timezone and the tick count, with no listener, timer or observer.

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
- `module:Chart/xPlacement` FR1 converts each x; on a time axis the result
  reads as epoch milliseconds, inside the Date range (FR2).
- `spec:AST-115` FR17 owns the default tick text on a time axis; FR9 keeps the
  tooltip and table text.
- `module:Chart/referenceLine` FR2 places a reference on the time axis as on a
  linear axis (FR7).

## Verification map

| Contract | Verification                                                                                                                                                                                | Representative states                                                                                                                                                                                                                                                                                                           | Mutation or failure expectation                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `Chart.test.tsx` layout cases                                                                                                                                                               | `Date` x with and without `xScaleType`; with and without a finite `xDomain`                                                                                                                                                                                                                                                     | a time axis without the option, or another axis with it, fails                                                                                                                                                                        |
| FR2      | `Chart.test.tsx` layout cases; expected pixels from independent millisecond arithmetic                                                                                                      | rows 1 day and 22 days apart; epoch numbers; `'2024'`, `[4]` and `[]`; an ISO 8601 string; an invalid `Date`; null x; 8.64e15 and 1e16 ms; a `Symbol` x                                                                                                                                                                         | evenly spaced rows, a parsed date string, a placed invalid `Date` or out-of-range value, or a swallowed conversion error fails                                                                                                        |
| FR3      | `Chart.test.tsx` layout cases                                                                                                                                                               | data extent; ascending, descending and equal `xDomain`; an `xDomain` end that is `NaN` or beyond the Date range; one instant, also at the Date range's end; no instant; a reference line beyond the data; a zero-width plot                                                                                                     | a rounded domain, an ignored valid `xDomain`, a widened equal `xDomain`, an unclamped single-instant domain, or ticks with no instant fails                                                                                           |
| FR4      | `ChartAxis.test.tsx` and `ChartGrid.test.tsx`; expected instants from independent calendar arithmetic                                                                                       | spans of 1 ms, seconds, minutes, hours, days, weeks, months and years; 29 February; a 2-day step across 31 January; tick counts −1, `NaN`, 2.7, 0, 5 and 5,000; a skipped and a repeated wall-clock hour; a timezone with a 45-minute offset; an equal domain at a whole millisecond, at `1.1` ms, and with a tick count of 0   | an instant off a step boundary, a step outside the list, a non-deterministic list, a rounded equal domain, a tick at a fractional millisecond, or a grid line and an axis tick generated from different lists fails                   |
| FR5      | `ChartAxis.test.tsx` and `ChartGrid.test.tsx` under the process timezones America/Los_Angeles and Asia/Kolkata; expected instants and labels from independent UTC and wall-clock arithmetic | hour ticks across 3 November 2024 in America/Los_Angeles with `xTimezoneID` absent and `'UTC'`; day and month ticks in Asia/Kolkata (+05:30) with both values; `xTimezoneID` omitted, `'local'` and `'UTC'` without `xScaleType`, in development and production builds; a tooltip and a table with `shortDate` beside UTC ticks | a boundary or label computed in another timezone, a repeated or shifted tick under UTC, a changed `shortDate` output, a missing development warning for a supplied value, a warning for an omitted one, or a production warning fails |
| FR6      | `Chart.test.tsx`                                                                                                                                                                            | `bar` with `xScaleType: 'time'`, with `Date` and numeric x, with and without `xDomain`; a `heatmapGL` grid; development and production builds                                                                                                                                                                                   | a switch away from the time axis, a drawn bar, a missing development warning, or a production warning fails                                                                                                                           |
| FR7      | `Chart.test.tsx`; type test                                                                                                                                                                 | `useChart().xScale` on a time axis; a numeric and a string reference line                                                                                                                                                                                                                                                       | a scale that is not linear over milliseconds, a widened `ChartScale`, or a placed string reference fails                                                                                                                              |
| FR8      | `ChartAxis.test.tsx`                                                                                                                                                                        | a `formatTick` that records its arguments and call count                                                                                                                                                                                                                                                                        | a tick passed as a number, or more than one call per generated tick, fails                                                                                                                                                            |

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

### DEC-2 — A time axis uses the continuous x conversion, read as milliseconds

**Reference:** `module:Chart/timeScale/DEC-2`
**Decider:** `<pending>`

Every continuous axis converts x the same way, so missing values match the
point pick and a linear and a time axis agree on what a value means. The
conversion is numeric, so a numeric string places as milliseconds while a
date string does not place: Chart never parses dates, because JavaScript reads
a date-only string as UTC and a date-time string without an offset as local
time, and the same column could shift by a day. Values outside the Date range
have no instant to show, so a time axis does not place them.

Rejected: parsing ISO 8601 strings on a time axis.

### DEC-3 — Ticks fall in the viewer's local timezone, or in UTC on request

**Reference:** `module:Chart/timeScale/DEC-3`
**Decider:** `<pending>`

The built-in `shortDate` and `monthYear` formatters, and the date fields of
Core's plain dates, read local time, and they stay that way. Ticks in the same
timezone keep a tick on the first of a month labelled with that day, also when
the caller formats x values with those formatters. Chart draws no SVG before it
measures its width, so a server render produces no tick to disagree with the
client. UTC gives every viewer identical ticks, so `xTimezoneID: 'UTC'` offers
it. The name and the `'local'` value follow Core's `Timestamp` `timezoneID`,
and the `x` prefix follows `xDomain`; the two values leave room for named
timezones later. The option has no effect without a time axis; the record
states that combination because a props type that rejected it would be a union
that callers could no longer extend.

Rejected: a separate `xScaleType: 'utc'`, because one value would then choose both the scale and the timezone.

### DEC-4 — The requested time axis wins over band-only series

**Reference:** `module:Chart/timeScale/DEC-4`
**Decider:** `<pending>`

A `bar` draws only on a band scale, and a categorical grid tiles bands. The
type system cannot reject them beside `xScaleType: 'time'`, because series are
a runtime array, so the record defines the combination (`spec:AST-002` FR15):
Chart keeps the axis the caller asked for, those series draw nothing, and
development builds say why. Switching the axis behind the caller's back would
be a hidden precedence.

Rejected: bars with a computed width on a continuous time axis, because uneven gaps need a bar-width rule.

### DEC-5 — The domain fits the data and ticks fall on calendar steps

**Reference:** `module:Chart/timeScale/DEC-5`
**Decider:** `<pending>`

Rounding a time domain out to tick boundaries can add up to a whole step of
empty plot, such as a blank month, so the automatic domain ends at the first
and last instants; a single instant gets a day around it so it sits in the
middle of the plot, unless clamping to the Date range makes the padding
uneven. Ticks fall on days, months and years that readers
recognize. Neighbouring ticks are one step apart on the calendar, except that
months differ in length and a 2-day step restarts on the first of each month.
Weeks start on Monday, as ISO 8601 weeks do.

Rejected: rounding the domain to tick boundaries.

### DEC-6 — The time axis is a linear scale over milliseconds

**Reference:** `module:Chart/timeScale/DEC-6`
**Decider:** `<pending>`

A time scale places instants exactly as a linear scale over epoch
milliseconds does. The time axis keeps that public numeric scale, so the
exported scale, series context and pointer event types stay the same for
every mark and caller, and a time axis differs from a linear one only in
behavior this record states: the Date range (FR2, FR3), calendar ticks (FR4)
and the series that draw nothing (FR6).

Rejected: adding a time scale type to the exported `ChartScale` union, which every reader that narrows the union would have to handle.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, x conversion,
tick text, tooltip and table text, reference-line placement, current audit
results or implementation steps. It links to their canonical owners.
