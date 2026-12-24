---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/timeScale
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas]
review_triggers: [public-api, behavior, layout, accessibility]
verified_by:
  [
    packages/charts/src/Chart.test.tsx,
    packages/charts/src/ChartAxis.test.tsx,
    packages/charts/src/ChartGrid.test.tsx,
    packages/charts/src/ChartTooltip.test.tsx,
    packages/charts/src/marks/marks.test.tsx,
  ]
parent_component: component:Chart
references:
  [
    spec:AST-002,
    spec:AST-115,
    module:Chart/xPlacement,
    module:Chart/referenceLine,
    module:Chart/utilityMarks,
    module:ChartAxis/labelFit,
    module:ChartTooltip/groupedPlacement,
    module:ChartTooltip/pointMode,
    module:ChartTooltip/hoverTint,
    module:ChartTooltip/touchInput,
    module:Chart/barShape,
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
    "packages/charts/src/ChartGrid.tsx",
    "packages/charts/src/ChartTooltip.tsx",
    "packages/charts/src/marks/bar.tsx",
    "packages/charts/src/barSpacing.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `Chart` accepts an optional `xScaleType: 'time'` and, for a time axis, an optional `xTimezoneID: 'local' \| 'UTC'` (default `'local'`). Without `xScaleType`, Chart picks the x scale as before. The types of `ChartScale`, `xDomain`, the series context and the pointer event are unchanged; on a chart that passes `xScaleType`, their values follow the time axis and `formatTick` receives `Date` values. |
| Behavior                | On an opted-in x axis, distance measures elapsed milliseconds. Bars use category fill on the smallest positive gap, without a maximum; lines, bars, ticks, references and inspection use the same range. Calendar labels thin on one line. A categorical-y series such as `heatmapGL` draws nothing and warns in development.                                                                                  |
| End-user impact         | Absent periods have no bars; a line still connects consecutive valid observations. Each time label is horizontal. A close pair of observations can make every bar narrow.                                                                                                                                                                                                                                      |
| Builder impact          | A time-series bar or line uses `Date` values and `xScaleType="time"`. Chart parses no date strings. The time scale accepts epoch milliseconds under FR2. Without the option, existing scale selection and category fitting apply. Tooltip and table headings keep `formatXValue`, separately from axis text.                                                                                                   |
| Compatibility/readiness | Additive: no output changes for a chart that does not pass the options.                                                                                                                                                                                                                                                                                                                                        |
| Review checks           | Reject unrequested scale changes, date parsing, categorical-y layout on time, a time-only width limit or fill ratio, a missing supported time bar, a shifted endpoint or grid, a clipped or rotated time label, incorrect hover geometry, a repeated formatter call or changed table rows.                                                                                                                     |
| Governing rules         | DEC-1 to DEC-7 and DEC-10; `module:Chart/xPlacement` FR1 (x conversion); `spec:AST-115` FR13, FR15 and FR17 (tick text); `module:Chart/referenceLine` FR2 (reference placement); `spec:AST-002` DEC-1 and FR15. Context, not basis: `component:Chart` (draft).                                                                                                                                                 |

This table is a review projection; the body below is authoritative.

## Intent

A time-series chart plots instants on x. A time axis places each row at its
instant, so the gaps between rows read in proportion and the axis ticks fall
on days, months and years. Named string months keep category placement without the option. Chart cannot tell the two
apart from the data, so the caller chooses the time axis.

This record contracts the `xScaleType` option, when the time axis applies,
which values it places, its domain, its tick instants, the timezone of those
ticks, and what the time axis is to the other readers of the x scale. Tick
text is `spec:AST-115`'s; x conversion is `module:Chart/xPlacement`'s.

## Compatibility and migration

- Released default preserved: `yes`. A chart without `xScaleType` keeps its x
  scale and output.
- Compatibility class: additive optional prop.
- Migration decision: DEC-1. Only `xScaleType="time"` selects calendar ticks and elapsed spacing together.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `xScaleType` option and when Chart builds a time x axis (FR1).
- Which converted values place on a time axis (FR2), the time domain (FR3),
  its tick instants (FR4), and the `xTimezoneID` option and the timezone of
  the ticks (FR5).
- Time-bar group budgets, offsets, compatible series and inspection geometry (FR6, FR10).
- The package-internal module `barSpacing.ts`, which holds the category band padding, the group gutter and the hover tint reach that category bars and time bars share (DEC-11).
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
- Caller-supplied bin edges, aggregation, a named IANA timezone,
  `Date` ends in `xDomain` — outside this contract. Chart parses no date strings.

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

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                | Review state   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | -------------- |
| FR1  | With `xScaleType: 'time'`, Chart MUST build a time x axis. Without `xScaleType`, Chart MUST select the x scale as it does without this module: a `Date` x without a finite `xDomain` stays on a band scale. Chart never infers a time axis from the data. Without opt-in a finite numeric window may still place Date values linearly as numbers. A string-key band keeps its category fit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-1                                | human decision |
| FR2  | On a time axis, a row's x MUST convert with `module:Chart/xPlacement` FR1, the conversion of every continuous axis, and the result reads as epoch milliseconds. Chart parses no date strings: a `Date` with a finite time places at its instant and a finite number at that many milliseconds. The conversion also places values that are not dates as it does on a linear axis: a numeric string such as `'2024'` places 2,024 ms after the epoch, a boxed number at its value, `[4]` at 4 ms and `[]` at 0 ms. A full ISO 8601 date string converts to no finite number and has no position, as do a missing x and an invalid `Date`. A conversion that throws, such as for a `Symbol`, throws out of the chart's render. A converted value outside the Date range has no position on a time axis; an ordinary linear axis keeps `module:Chart/xPlacement` FR1. The distance between two positioned rows is proportional to the milliseconds between them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-2; `module:Chart/xPlacement` FR1 | human decision |
| FR3  | The time domain MUST be a finite `xDomain` whose two ends lie inside the Date range, read as epoch milliseconds and used as given: ascending, descending (later instants on the left) or equal (every instant at the middle of the plot). An `xDomain` with an end that is not finite or lies outside the Date range is ignored. Otherwise the domain runs from the earliest to the latest positioned instant, joined with the x values inside the Date range that series ask an automatic x range to include, such as a reference line's numeric `x`; it is not rounded out to tick boundaries. When that automatic extent is a single instant t, the domain is t − 43,200,000 ms to t + 43,200,000 ms, each end clamped to the Date range. When there is no such instant, the axis has no domain: no row and no numeric reference value has an x position, and the axis and grid draw no x ticks. The shared pixel range reserves the larger of the existing overhang and the time-bar allowance (FR6), never both added; in a zero-width plot every instant maps to the plot's left edge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-5                                | human decision |
| FR4  | For the same domain, axis timezone and tick count, ChartAxis and ChartGrid MUST use the same tick instants: the grid draws a line at every generated instant, and ChartAxis fits only its labels and associated strokes under FR9. Different requested counts may yield different instants. Chart sanitizes the tick count: a negative or non-finite count becomes 5, a fraction rounds down, a count above 1,000 becomes 1,000, and 0 generates no ticks. The ticks include every instant in the domain, ends included, on a boundary of one of these steps: 1, 5, 15 and 30 seconds; 1, 5, 15 and 30 minutes; 1, 3, 6 and 12 hours; 1 and 2 days; 1 week; 1 and 3 months; for longer spans, 1, 2 or 5 times a power of ten years; for shorter spans, 1, 2 or 5 times a power of ten milliseconds, never less than 1 ms. A step's boundaries are its multiples counted from the start of the next larger unit, on the wall clock of the axis timezone: 15-minute steps fall at :00, :15, :30 and :45; 6-hour steps at 00:00, 06:00, 12:00 and 18:00; 2-day steps on days 1, 3, 5 and so on of each month, so a step restarts on the first; week steps on Mondays at 00:00; month steps on the first day of each month and 3-month steps on the first days of January, April, July and October; year steps on 1 January of years divisible by the step. A boundary that the timezone skips moves to the first instant after the skipped time, a boundary that it repeats has a tick at each of its instants, and each instant occurs once. Chart picks the step from the domain's length and the tick count so that about that many ticks fall in the domain; the same domain, timezone and tick count always give the same step and instants. An equal domain stays exact, ends not rounded: it has one tick, on the 1 ms step, when the tick count is positive and its instant is a whole number of milliseconds inside the Date range, and no tick otherwise, so `[1.1, 1.1]` has none. The y axis keeps its numeric ticks. Tick generation depends on the domain, not the presence or width of bars. | DEC-5                                | human decision |
| FR5  | Tick boundaries MUST fall in the axis timezone (DEC-3), and the default tick text reads in the same timezone (`spec:AST-115` FR17). The axis timezone is the viewer's local timezone when `xTimezoneID` is absent or `'local'`, and UTC when it is `'UTC'`. UTC repeats and skips no wall-clock time, so no tick boundary moves or repeats in it. Without `xScaleType: 'time'`, a supplied `xTimezoneID`, `'local'` or `'UTC'`, changes nothing, and Chart warns once per mounted chart in development; a production build does not warn, and an omitted `xTimezoneID` never warns. `shortDate`, `monthYear`, the tooltip and the table read as they do without the option.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-3                                | human decision |
| FR6  | A time axis MUST draw eligible bars at their instants without changing the domain to bands. The budget is common to all bar series. A categorical-y series (`layout.yBandKey`, including `heatmapGL`) MUST NOT draw. Chart warns once per mounted chart in development naming the excluded types, never in production. It removes these series before scale, band, baseline, grouping, stacking, legend, pick and tooltip derivation. They add no y band or domain hint and cannot suppress a supported line or bar. Raw source rows remain available; a series without a value key adds no data column. An all-excluded chart has no plotted target or series row. No warning or fallback for supported bars. The geometry rules below apply.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | DEC-4; `spec:AST-002` FR15           | human decision |
| FR7  | On a time axis, the chart's x scale MUST be a linear scale over epoch milliseconds, so the types of `ChartScale`, `useChart().xScale`, each series context's `xScale` and the pointer event are unchanged. On a chart that passes `xScaleType: 'time'`, their values follow FR2 to FR4: positions follow elapsed time, `invert` returns milliseconds, `isBandScale` returns false, and `formatTick` receives `Date` values (FR8). Every reader that tells a linear scale from a band scale treats the time axis as linear: `module:Chart/xPlacement` FR1, `module:Chart/referenceLine` FR2, which places a finite number inside the Date range as epoch milliseconds and gives a string no position, and the point pick. FR7 limit: a caller's own chart child that calls `xScale.ticks()` gets linear-millisecond ticks, not the calendar ticks of FR4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-6                                | human decision |
| FR8  | On a time axis, ChartAxis MUST call a supplied `formatTick` at most once for each generated tick in each axis fit, with the tick instant as a `Date`. A string result supplies the text before FR9, and `null` or `undefined` shows the default text (`spec:AST-115` FR15, FR17).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `spec:AST-115` FR15                  | human decision |
| FR9  | Every visible time x tick MUST occupy a single horizontal line on the tick’s center. Select a subset by calendar boundaries under the rules below; never wrap, turn or stagger time ticks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | DEC-1; `spec:AST-115` FR17           | human decision |
| FR10 | Bar grouping, highlighting and inspection MUST use the same settled group geometry as FR6, including mixed plots and resizes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | DEC-4                                | human decision |

### FR6 — Width and placement

- The input is Chart’s shared rows. A row participates in the width budget when its converted x is valid, lies in the inclusive visible domain and the row has at least one own property for a supported bar data key. An explicit null, undefined or non-finite y still reserves its time; a row with no bar key is line-only and does not narrow bars. Neither calendar ticks, annotation hints nor a line-only timestamp contributes to the gap. All eligible plotted values still participate in the ordinary axis-domain rules. Off-window bars have no rectangle or pick. A bar with missing y draws no rectangle; retain existing stack, sign and zero-baseline semantics for valid values.
- Δ is the smallest positive difference in milliseconds between any two distinct participating instants, regardless of row order. Do not reorder input, sum duplicate rows or infer calendar durations. Identical instants share one slot; duplicate values of one series can overpaint in input order. With no participant, add no bar inset. An absent period creates no bar. Lines connect adjacent provided observations in input order; an explicitly missing line value breaks the line as usual. A close pair can narrow every group. Local days may span 23 or 25 hours; February and March have different lengths. Use actual elapsed gaps even for a reversed domain.
- For two or more distinct participating instants, one slot is the smallest positive gap projected through the chart’s settled time scale. The time-bar group takes the same share of that slot as an ordinary category bar takes of its band step. Use the same category inner and outer padding, not the zero padding for categorical grids. There is no separate time fill constant and no maximum width. At each physical end of the shared range reserve half a group plus the ordinary category outer padding in slot units, or the largest other mark overhang if greater, bounded by half the plot width. This inset does not expand the domain. On an evenly spaced series spanning the domain, with no larger overhang, both kinds of axis give the same centers and widths at a given plot width. Unequal gaps change spacing, not the shared fill rule.
- One distinct participating instant, including duplicates only, uses the width of a single ordinary category in the same plot. There is no measured gap. Reserve half that width or the other marks’ larger overhang, bounded by half the plot width. An equal explicit domain puts the bar at the center; a nonzero explicit window keeps the bar at its mapped instant. An empty set of participating instants adds no bar inset. A zero-width plot or a collapsed range on a nonzero span draws no bars. A positive pixel floor cannot override available space. FR6 limit: a subpixel mark may be indistinct; sparse marks can be wide.
- B is the width of the whole group. A lone series uses B. A stack shares its slot and keeps the existing stack order. Within a named group, one slot per distinct stack name or unstacked series key in declaration order; use the existing group gutter and nonnegative subdivision. The whole group is centered on the time coordinate. Separate ungrouped series are not implicitly grouped. Plot clipping still applies. The chart, all marks, grid, references, pointer and inverse lookup use the same inset range. Lines pass through group centers at shared timestamps, not individual offset bars. A linked error bar paints at its individual bar or stack center; its resolved and pointer x remain its own, as `module:Chart/utilityMarks` FR-E1–2 specify. Width does not depend on tick labels, `tickCount` or `maxTicks`.

### FR9 — Calendar label selection

Each visible time x label occupies exactly one horizontal line at its own tick, including with `maxTicks`, long localized text, explicit `truncate`, top placement or a narrow plot. No wrapping, rotation, stagger or label shifting. Treat hard line breaks as spaces for drawing. The category-only `maxLabelLines` does not add rows. Use `module:ChartAxis/labelFit` FR3’s script-aware estimate and FR12’s text direction, not its rotation ladder. Keep direction and grapheme safety. The ordinary numeric and band paths keep their density, cap precedence and insets.

Every nonblank generated tick keeps its label if the final text fits and the cap permits it. An end that cannot fit alone is omitted without thinning the rest when the others fit together within the cap in their final wording, and all nonblank generated labels, in the final wording they have when all are printed, after `truncate`, would fit together apart from the omitted ends crossing the SVG edge; only printed labels count against the cap (DEC-10). Otherwise the visible interior labels follow the **finest fitting coarser calendar interval** from FR4 in the axis timezone, not a stride through data rows or strings. Only generated ticks on that interval’s boundaries qualify. A daily grid can retain Mondays; a monthly grid can retain January, April, July and October. A two-day grid need not contain every Monday. No label introduces an off-grid tick.

The endpoints are the first and last nonblank generated ticks in display order, not necessarily the domain ends or data rows. Both stay visible when they fit together and the cap permits two. An end that cannot fit alone is omitted, not moved. If the two cannot coexist, the first fitting end in display order takes precedence.

An interval fits when it contributes at least one interior label and all its nonblank interior labels clear of the retained endpoints fit together within the cap, including those endpoints. An interior label that would collide with an endpoint gives way to it; arbitrary omissions between interior labels do not make a finer interval fit. If no interval fits, the fitting endpoints remain. If neither endpoint nor an interval fits and the cap permits a label, the first nonblank generated tick in display order whose complete text fits alone keeps its label. Fit depends on final contextual wording after explicit truncation. Each visible label stays inside both SVG edges and its one-line room and clears its neighbors within FR3’s estimate limits in `module:ChartAxis/labelFit`.

**Cap precedence.** A positive whole `maxTicks` is an upper bound on printed time labels, not a request for overlap. A cap of one prefers the first fitting label in display order. Use the existing effective legacy count for other values as a ceiling, not its stride indices: absent, zero, NaN and positive infinity leave the full list available, negative values give none and positive fractions use the legacy selection count. A zero `tickCount` generates no candidates. Never thin the grid because a label cap was supplied. Explicit `truncate` still applies once, after final wording, with one ellipsis only.

**Extreme fallback.** When the cap allows text but no complete post-`truncate` candidate fits by itself, use the eligible tick with the largest symmetric room inside the SVG, earlier in display order on ties. Show one whole-grapheme prefix plus one ellipsis, never a clipped character or bare ellipsis. If a grapheme and ellipsis cannot fit, or no line fits vertically, show no label or associated stroke. Never remove marks to fit a date. A shortened visible time tick exposes the full pre-truncation wording on hover or tap under `module:ChartAxis/labelFit` FR11, with the same limits; no target for omitted text. The fit does not grow the numeric inset or add a tab stop.

### FR10 — Group inspection

- With an enabled x-group tooltip, preserve nearest-x selection and the original data index. For a chart with time bars, compare group centers, not offsets of constituent rectangles. Between equally near instants use original row order. Among eligible rows at the selected instant, prefer the first input row with a rendered bar, otherwise the first eligible row. The group tint and all card values use that one row, not merged values from coincident rows. A later bar-only row therefore wins over an earlier line-only row at the same instant; its missing line value stays missing and no point is borrowed from another row. The shared pointer contract keeps the selected series point’s resolved coordinates. Anchor the grouped card at the selected instant; respect `module:ChartTooltip/groupedPlacement` for card placement. Coincident rows are not merged and the pointer cannot distinguish all of them. A missing date has no synthetic row or card; a nearby original row can still be nearest. A valid selected line with no bar at that instant uses the existing crosshair. A time bar without a finite rectangle adds no pointer candidate. Rows with missing values remain in the table; when a line still places the row the card may report a missing bar value. Point-only charts keep `module:ChartTooltip/pointMode`.
- With `hoverIndicator` enabled at a rendered time bar, `ChartTooltip` draws one non-interactive rectangle in the hover tint of `module:ChartTooltip/hoverTint` FR1 for the full group, never one per stack, slot or series. Start with [center − B/2, center + B/2], add up to the existing 8 CSS px on each side, stop at the plot sides and the midpoints to the preceding and following distinct on-screen bar-group centers. Use the physical order after reversal. With no neighbor on one side only the plot edge bounds that side. Preserve the existing vertical extent (plot height plus up to 8 px of available top inset). Its four corners use the radius of `module:Chart/barShape` FR2, capped at half the rectangle's rendered width and height and rounded down to a whole CSS pixel. The tint is not a hit target or a duration encoding. Use it instead of a crosshair at that instant, including a mixed chart. Bars have no hover dot; keep eligible line dots. Disable the highlight with `hoverIndicator={false}`; remove it on hover leave, lost selection or unmount; a kept touch selection stays after a lift and ends as `module:ChartTooltip/touchInput` FR3–FR5 state. Move card, indicator and marks together on resize, pan or data change, never from the thinned label list.
- The grouped card shows the selected row’s raw x through `formatXValue` and supported series values through their formats. A custom renderer keeps the raw x. The table keeps source order and rows, including duplicate timestamps, when its existing key and size conditions hold. Do not substitute tick wording for headings. Locale defaults and nullish fallbacks follow `spec:AST-115`. Hiding tick labels cannot remove a pointer position.

### Transformation and precedence order

- **ORD1 — Scale.** `xScaleType` absent → existing selection, and a set `xTimezoneID` only warns in development. `xScaleType: 'time'` → time axis in the `xTimezoneID` timezone, with bars supported and categorical-y series excluded (FR6).
- **ORD2 — Domain.** A finite `xDomain` inside the Date range → used as given. Otherwise → positioned instants joined with series x hints → a single instant widens by 43,200,000 ms each way → no instant gives no domain (FR3).
- **ORD3 — Ticks.** Domain, axis timezone and sanitized tick count → shared tick instants (FR4, FR5) → ChartGrid draws every instant; ChartAxis shows only the labels and corresponding strokes that fit under FR9 with final context and `truncate` (`spec:AST-115` FR17). Selection does not cause extra `formatTick` calls (FR8).

### Performance and resources

- **PR1 — Derived ticks.** For the same domain, timezone and tick count, the first rendered axis and grid agree on the tick instants (FR4–FR5).

- **PR2 — Stable fit.** Pointer movement alone does not change bar widths, grid positions or the visible tick set, measure tick text or call `formatTick`. Each axis fit respects the call limit in FR8 even when several calendar intervals could fit. After a change to width, data, type metrics, locale, calendar, timezone, caps, domain or format, the result matches a fresh fit with those inputs. Widening the plot restores labels that fit. The plot does not cycle between layouts.

## Accessibility contract

- **AR1 — Data alternative unchanged.** The time axis changes no text of the
  hidden data table or the tooltip; x values there read as `spec:AST-115` FR9
  and a caller's `formatXValue` say.

- **AR2 — Keyboard and assistive technology.** No new focus stop, keyboard selection model, announcement or tooltip association. Preserve the named chart image and existing description. A keyboard cannot reveal an individual bar’s card or a shortened tick’s pointer tooltip. When no hidden table is available, such as above the existing cell threshold, this can leave no equivalent per-row access. Even when present, the table is not a transcript of generated dates. Neither the 6% tint nor the pointer readout provides a keyboard alternative. No change to motion settings.

## Design relationships

| Anatomy or state | Design requirement                                             | Representation authority | Module contract |
| ---------------- | -------------------------------------------------------------- | ------------------------ | --------------- |
| time ticks       | calendar boundaries in proportion to time, one horizontal line | human-selected           | FR4, FR9        |

## Parent and system relationships

- `component:Chart` (draft context) describes the scale set, x-scale selection without
  `xScaleType`, render order and the pointer; this record owns only the time
  axis.
- `module:Chart/xPlacement` FR1 converts each x; on a time axis the result
  reads as epoch milliseconds, inside the Date range (FR2).
- `spec:AST-115` FR17 owns the default tick text on a time axis; FR9 keeps the
  tooltip and table text.
- `module:Chart/referenceLine` FR2 places a reference on the time axis as on a
  linear axis, subject to the Date range (FR7).

- `module:Chart/utilityMarks` FR-E1 and FR-E2 keep a linked whisker’s paint position separate from its pointer position.
- `module:ChartTooltip/pointMode` FR1 and FR8 and `module:ChartTooltip/groupedPlacement` FR1–FR4 govern inspection mode, renderer and card placement.

## Verification map

| Contract  | Verification                                                                                                                                                                                | Representative states                                                                                                                                                                                                                                                                                                           | Mutation or failure expectation                                                                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1       | `Chart.test.tsx` layout cases                                                                                                                                                               | `Date` x with and without `xScaleType`; with and without a finite `xDomain`                                                                                                                                                                                                                                                     | a time axis without the option, or another axis with it, fails                                                                                                                                                                                                     |
| FR2       | `Chart.test.tsx` layout cases; expected pixels from independent millisecond arithmetic                                                                                                      | rows 1 day and 22 days apart; epoch numbers; `'2024'`, `[4]` and `[]`; an ISO 8601 string; an invalid `Date`; null x; 8.64e15 and 1e16 ms; a `Symbol` x                                                                                                                                                                         | evenly spaced rows, a parsed date string, a placed invalid `Date` or out-of-range value, or a swallowed conversion error fails                                                                                                                                     |
| FR3       | `Chart.test.tsx` layout cases                                                                                                                                                               | data extent; ascending, descending and equal `xDomain`; an `xDomain` end that is `NaN` or beyond the Date range; one instant, also at the Date range's end; no instant; a reference line beyond the data; a zero-width plot                                                                                                     | a rounded domain, an ignored valid `xDomain`, a widened equal `xDomain`, an unclamped single-instant domain, or ticks with no instant fails                                                                                                                        |
| FR4       | `ChartAxis.test.tsx` and `ChartGrid.test.tsx`; expected instants from independent calendar arithmetic                                                                                       | spans of 1 ms, seconds, minutes, hours, days, weeks, months and years; 29 February; a 2-day step across 31 January; tick counts −1, `NaN`, 2.7, 0, 5 and 5,000; a skipped and a repeated wall-clock hour; a timezone with a 45-minute offset; an equal domain at a whole millisecond, at `1.1` ms, and with a tick count of 0   | an instant off a step boundary, a step outside the list, a non-deterministic list, a rounded equal domain, a tick at a fractional millisecond, or a grid line and an axis tick generated from different lists fails                                                |
| FR5       | `ChartAxis.test.tsx` and `ChartGrid.test.tsx` under the process timezones America/Los_Angeles and Asia/Kolkata; expected instants and labels from independent UTC and wall-clock arithmetic | hour ticks across 3 November 2024 in America/Los_Angeles with `xTimezoneID` absent and `'UTC'`; day and month ticks in Asia/Kolkata (+05:30) with both values; `xTimezoneID` omitted, `'local'` and `'UTC'` without `xScaleType`, in development and production builds; a tooltip and a table with `shortDate` beside UTC ticks | a boundary or label computed in another timezone, a repeated or shifted tick under UTC, a changed `shortDate` output, a missing development warning for a supplied value, a warning for an omitted one, or a production warning fails                              |
| FR6       | `Chart.test.tsx`, `marks.test.tsx`, independent geometry and browser checks                                                                                                                 | bars with Dates or epochs, one or repeated instant, line-only and null rows, DST, close pairs, missing months, grouped stacks, explicit and reverse windows, categorical y                                                                                                                                                      | a maximum width, divergence from ordinary category fill on the same slot, an excluded valid bar, minimum based on labels or zero gaps, band fallback, clipped end, or categorical grid affecting the time chart fails                                              |
| FR7       | `Chart.test.tsx`; type test                                                                                                                                                                 | `useChart().xScale` on a time axis; a numeric and a string reference line                                                                                                                                                                                                                                                       | a scale that is not linear over milliseconds, a widened `ChartScale`, or a placed string reference fails                                                                                                                                                           |
| FR8       | `ChartAxis.test.tsx`                                                                                                                                                                        | a `formatTick` that records its arguments and call count during fitting, resize and hover                                                                                                                                                                                                                                       | a tick passed as a number, more than one call per generated tick in each axis fit or a call due to hover alone fails                                                                                                                                               |
| FR9       | Browser and independent calendar fixtures                                                                                                                                                   | daily, monthly, irregular, DST, labels widening after context, narrow endpoints, a first end that cannot fit beside a narrow left inset while the other generated labels fit, a lone fitting interior tick, an omitted end that starts to fit with and without a cap, caps and resize                                           | a second baseline, angle, arbitrary stride, missing fitting singleton, generated labels dropped beside an omitted end although they and the full list fit, or label-driven grid change fails                                                                       |
| FR10, AR2 | Group and inspection fixtures, browser and accessibility tree                                                                                                                               | missing dates, duplicate instants (a line-only row before a bar-only row), side-by-side and stacked bars, bar and line, hover disabled, a kept touch selection, Core's base theme and Neutral, close pairs, reversed domain, keyboard and table bounds                                                                          | a card that borrows values across rows, a per-bar tint, a tint other than hoverTint FR1 or a radius other than barShape FR2, a tint removed after a touch lift, incorrect midpoint, lost line dot, wrong card row, new focus stop or invented keyboard route fails |
| DEC-11    | `timeBars.test.ts` and `ChartTooltip.test.tsx` cross-path parity cases                                                                                                                      | band width and group split through Chart's layout and the bar mark, and the tint reach through `ChartTooltip`, at evenly spaced instants                                                                                                                                                                                        | a path that keeps its own padding, gutter or tint reach fails                                                                                                                                                                                                      |

## Decision log

### DEC-1 — The caller opts in to a time axis

**Reference:** `module:Chart/timeScale/DEC-1`
**Decider:** `marie-lucas`, `2026-12-22`

Two charts with the same `Date` rows can need different axes: a chart can compare named dates, or it can show the real elapsed time between readings. Only the caller knows which (`spec:AST-002` DEC-1). So the
time axis is an explicit option, and a chart that does not ask for it keeps its axis.

Rejected: inferring a time axis from `Date` values, because it changes every existing `Date`-x chart without a caller choice.

### DEC-2 — A time axis uses the continuous x conversion, read as milliseconds

**Reference:** `module:Chart/timeScale/DEC-2`
**Decider:** `marie-lucas`, `2026-12-22`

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
**Decider:** `marie-lucas`, `2026-12-22`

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

### DEC-4 — A time bar uses the smallest positive gap

**Reference:** `module:Chart/timeScale/DEC-4`
**Decider:** `marie-lucas`, `2026-12-22`

A bar represents a reading at an instant, not a bin that fills the time until the next reading. The smallest positive gap defines one slot and preserves missing periods. Sharing the ordinary category band’s fill and edge padding keeps evenly spaced bars visually consistent across scales. Grouped series divide the same budget with their ordinary gutters. No time-only maximum applies. An isolated close pair narrows all bars. A hard minimum that exceeds the available gap would hide the distinction between observations. The time axis stays continuous; a categorical-y series remains excluded.

### DEC-5 — The domain fits the data and ticks fall on calendar steps

**Reference:** `module:Chart/timeScale/DEC-5`
**Decider:** `marie-lucas`, `2026-12-22`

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
**Decider:** `marie-lucas`, `2026-12-22`

A time scale places instants exactly as a linear scale over epoch
milliseconds does. The time axis keeps that public numeric scale, so the
exported scale, series context and pointer event types stay the same for
every mark and caller, and a time axis differs from a linear one only in
behavior this record states: the Date range (FR2, FR3), calendar ticks (FR4)
and time-bar placement and categorical-y exclusions (FR6).

Rejected: adding a time scale type to the exported `ChartScale` union, which every reader that narrows the union would have to handle.

### DEC-7 — A time-bar group takes the chart hover tint

**Reference:** `module:Chart/timeScale/DEC-7`
**Decider:** `marie-lucas`, `2026-12-22`

The hovered time-bar group uses the same tint and corner radius as the bar band
(`module:ChartTooltip/hoverTint` FR1, `module:Chart/barShape` FR2), and a kept
touch selection keeps it after a lift (`module:ChartTooltip/touchInput` FR3), so
every bar hover reads alike.

Rejected: current color with a fixed 4 px radius, because it ignores the theme's tint and radius.

### DEC-10 — An end that cannot fit drops only itself

**Reference:** `module:Chart/timeScale/DEC-10`
**Decider:** `marie-lucas`, `2026-12-23`

The first or last label is often a few pixels short of room at the chart's edge, for example beside a narrow left inset, while every other label fits. Dropping only that end keeps the axis on its generated step. The others must still fit as they would with every label printed, so when the end fits again it appears and no other label goes, as long as `maxTicks` permits every label.

Rejected: counting the generated step as an interval once an end is omitted, because more room could then remove most labels.

### DEC-11 — Category and time bars read one spacing module

**Reference:** `module:Chart/timeScale/DEC-11`
**Decider:** `<pending>`

FR6 and FR10 give time bars the ordinary category bar's padding, group gutter and hover tint reach. `packages/charts/src/barSpacing.ts` holds those three values with no imports. Chart's layout reads the band padding, the bar mark reads the gutter, `ChartTooltip` reads the tint reach, and the time-bar geometry reads all three, so a retune changes both kinds of bar together. The module has no imports because the bar mark must not load the shared-slot code that the time-scale module reaches. The existing modules hold either the category path or the time path, not both.

Rejected: a copy of each value in the time-bar geometry, because a retune of one path would silently break the match FR6 requires.

## Open questions

- **OQ1 — Sparse bars on wide charts.** (`human-design`) Would a common maximum improve readability for both ordinary category and elapsed-time bars? Neither axis imposes a maximum under this contract. The question covers both kinds together, including singletons and grouped stacks.

## Content boundary

This record does not duplicate consumer signatures or examples, x conversion,
tick text, tooltip and table text, reference-line placement, current audit
results or implementation steps. It links to their canonical owners.
