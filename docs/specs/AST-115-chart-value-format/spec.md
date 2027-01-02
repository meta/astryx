---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-115
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-11
phase: accepted
owners: [cixzhang, marie-lucas]
affects_architecture: []
affects_families: []
affects_contributing: []
affects_consumer_docs: [Chart, ChartTooltip, ChartAxis]
---

# Chart value format system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/Chart.tsx",
    "packages/charts/src/ChartTooltip.tsx",
    "packages/charts/src/ChartAxis.tsx",
    "packages/charts/src/tooltip.ts",
    "packages/charts/src/types.ts",
    "packages/charts/src/formatters.ts",
    "packages/charts/src/marks/**"
  ]
}
```

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

A chart's values read the same way in its default tooltip and in its hidden
data table. A builder declares once how a series' values and the chart's x
values read, for example
`$152K` and `Mar 2025`. The tooltip that pointer users see and the hidden
data table that screen reader users hear both show that text. A revenue chart
does not announce `152300` while its tooltip says `$152K`, and a missing value
reads the same on both surfaces. Without a declared format, axis ticks, the
tooltip, and the table share one default text. On a time axis, the ticks read
dates instead (FR17), and so does the default text of an instant x in the
tooltip heading and the table (FR22); series values keep the shared default.

## Non-goals

- The text a custom `formatTick` returns. Value formats never derive from it,
  and it never derives from them (DEC-2); only the default tick text outside a time axis is shared
  (FR13, FR17).
- Header text in the hidden data table, apart from the x text of row headers
  (FR6). `component:Chart` owns the x and series column headers, and
  `module:Chart/heatmapCells` owns a heatmap table's column headers.
- Words around a present value, such as a unit noun. These come from the
  catalog (`architecture:internationalization` INV1a); a format returns the
  value's own text.
- Locale-aware default text, such as grouped numbers or localized dates, for a
  present value that has no declared format. That default is outside this
  record and keeps FR9's output. The exceptions are a tick on a time axis
  (FR17) and an x value on a time axis (FR22).
- The accessible name of the chart image, which uses series labels and never
  values.
- Value formats for the WebGL marks (`dotGL`, `dotGLInteractive`, `heatmapGL`,
  `streamGL`). Their `ChartTooltip` rows show values without a format (FR9,
  DEC-7). FR14 covers which of them have rows.
- Equivalent internal implementations remain valid when they satisfy this
  contract.

## Public contract

```tsx
<Chart
  data={rows}
  xKey="month"
  formatXValue={monthYear}
  series={[
    bar('revenue', {label: 'Revenue', formatValue: currency('$')}),
    line('margin', {label: 'Margin', formatValue: percent}),
  ]}
  axes={<ChartAxis position="left" formatTick={compactNumber} />}
  tooltip
/>
```

## Requirements

- **FR1 — One format type.** `@astryxdesign/charts` exports
  `ChartValueFormat`, a function of `(value: unknown, locale: Locale,
calendar: CalendarSystem) => string | null | undefined`. A format returns the
  display text for one value, an empty value included, or `null` or
  `undefined` for the chart's default text (FR8). The built-in `compactNumber`,
  `percent`, `shortDate`, and `monthYear` formatters, and the functions that
  `currency(symbol)` and `fullNumber(options)` return (FR11, FR16), are
  `ChartValueFormat` values without a wrapper. A format that ignores `locale`
  and `calendar`, such as a closure over the caller's own formatter, is also
  valid.
- **FR2 — A series declares how its values read.** The `bar`, `line`, `area`,
  `dot`, and `candlestick` builders accept an optional
  `formatValue: ChartValueFormat`. The resulting `SeriesDef` carries
  it as a read-only `formatValue`, and a custom series definition may set it
  the same way. The format applies to every data key the series reads, so the
  open, high, low, and close values of one candlestick read alike. Utility
  marks, such as `band`, `errorBar`, `referenceLine`, and `trendLine`,
  annotate the data rather than plot values a reader compares. They take no format,
  because neither the tooltip nor the data table shows them. The WebGL mark
  builders take no
  format (DEC-7); a WebGL series that reads a data key shows that value with
  FR8 and FR9.
- **FR3 — The chart declares how its x values read.** `Chart` accepts an
  optional `formatXValue: ChartValueFormat` for the value under `xKey`.
  `useChart()` exposes the same `formatXValue`, so a `ChartTooltip` composed as
  a chart child shows the same x text as the built-in tooltip.
- **FR4 — Chart supplies the provider's locale and calendar.** Each call
  receives the `InternationalizationProvider` locale and the calendar that
  provider resolves, or `gregory` when there is no provider calendar or the
  runtime cannot show it (`architecture:internationalization` INV8 and INV10).
  A provider locale or calendar change re-renders the formatted text (INV4).
  The server and the client produce the same text for the same provider
  values. On a time axis, Chart renders the hidden table and its summary only
  after it measures its width, as it renders the plot, so a server render
  writes no x text that a viewer's timezone could change (FR22, DEC-14).
- **FR5 — The tooltip shows formatted values.** The default tooltip body shows
  the x text as its heading. It shows each row's value text, both as the
  single bare value and in labelled rows. Each `TooltipSeriesValue` row carries
  `formattedValue: string`, the text that the row shows, beside the raw
  `value`, and a custom
  `tooltip.render` receives these rows. The raw `xValue` and raw row values
  stay unchanged.
- **FR6 — The hidden data table shows formatted values.** Each row header
  shows the x text, in the per-row table and in a heatmap table alike. Each cell in the ordinary per-row table shows the value text of the first
  primary series, in `series` order, that reads the cell's data key; a heatmap
  table's body cells follow FR14.
- **FR7 — Surfaces agree.** For one data row and one primary series, the
  tooltip row text and the data-table cell text are identical, for present and
  empty values alike. Two series that read the same data key with different
  formats are the one exception: the table column follows FR6, and each tooltip
  row follows its own series.
- **FR8 — Empty values and the default text.** An empty value is `null` or
  `undefined`; every other value, `NaN` and infinities included, is a present
  value. When the series declares `formatValue`, Chart calls it for an empty
  value too, so the caller chooses the text. The tooltip and the data table
  show the default text, the catalog message `@astryx.chart.noData` (English
  default: "No data") resolved through the translator for the provider
  locale, in two cases: the value is empty and the series declares no format,
  or any `formatValue` or `formatXValue` call returns `null` or `undefined`.
  A returned string, the empty string included, is shown as given. The x
  value follows the same rules with `formatXValue`.
- **FR9 — No format means unchanged text for present values.** A series
  without `formatValue` and a chart without `formatXValue` render
  `String(value)` for present values, except an x value on a time axis
  (FR22).
- **FR10 — Formatting is display only.** Formats never change scales, domains,
  layout, hover selection, colors, or the raw values that render callbacks
  receive. One exception: on a category axis, the tick text that
  `formatTick` gives decides how its labels fit and the inset they take
  (`module:ChartAxis/labelFit`); value formats never change layout. Time tick
  text affects label visibility, not the scale, plot geometry or bar width. A format
  that throws propagates its error to the caller, as `ChartAxis`
  `formatTick` does. Its string output is rendered as text, never
  as markup.
- **FR11 — `currency()` uses the supplied locale.** The function that
  `currency(symbol, locale?)` returns takes the value and an optional
  call-time locale. A locale given to the factory wins. Without one, the
  call-time locale applies, so `currency('$')` as a series format follows the
  provider locale that Chart supplies (FR4). With neither,
  `architecture:internationalization` INV9 governs the result.
- **FR12 — Built-in formatters defer empty values to the chart.**
  `compactNumber`, `percent`, `shortDate`, `monthYear`, and the functions that
  `currency()` and `fullNumber()` return return `undefined` for a `null` or
  `undefined` input, so the chart shows its default text (FR8). An empty value never reads `0`,
  `0%`, `$0`, `null`, or `undefined`. For a present value, each built-in
  returns a string with its existing output, except that a value that reads
  as zero has no minus sign (FR18) and that the number built-ins defer a
  blank string or a boolean (FR20).

- **FR13 — One default text for ticks, tooltip, and table.** A `ChartAxis`
  without `formatTick` shows each ordinary numeric tick value as
  `String(value)`, the same default that FR9 gives the tooltip and the data
  table. Those three surfaces use one shared numeric default. A band-scale tick keeps its category string. A tick on a time axis
  (`module:Chart/timeScale`) shows FR17's date text instead. An explicit
  `formatTick` wins over the default (DEC-2). Compatibility: this is a
  default change, visible to every caller who sets no `formatTick` on a
  non-time continuous axis. Digit grouping, the typographic minus, and d3's shared
  tick precision disappear: a year axis reads `2019`, not `2,019`, and a
  `0.0` tick reads `0`. The charts package is private, so the change is
  outside the published compatibility promise (`spec:AST-017` FR2).
- **FR14 — A series without a value key adds no value text.** A primary series
  that reads no data key, such as `heatmapGL` and `streamGL`, adds no tooltip
  row and no data-table column. FR8's default text never stands in for a value
  that the series does not read. A chart in cell mode
  (`module:ChartTooltip/cellMode`) is the exception for the tooltip: its card
  has one row for the hovered cell, whose value is the cell's value or `null`
  for a missing cell, resolved before FR8 and FR9 apply. A heatmap still adds no column to the ordinary per-row table. The separate
  heatmap table that `module:Chart/heatmapCells` FR4 and FR5 define shows each
  pair's value as `String(value)` (FR9), without a format, or FR8's default text ("No data") for a pair with no finite value.
- **FR15 — Axis ticks take the same format type.** `ChartAxis` accepts an
  optional `formatTick: ChartValueFormat` for its tick text. It is called with
  the tick value (a `Date` on a time axis) and the locale and calendar that FR4 describes. A result of
  `null` or `undefined` shows the default tick text (FR13, or FR17 on a time
  axis), and a returned string is shown as given, before `truncate` and, on a
  category axis, the label fit of `module:ChartAxis/labelFit` apply. Time
  labels follow FR17 and `module:Chart/timeScale` FR9. Every value format,
  the built-in formatters included, works as a `formatTick` without a wrapper,
  and a function of `(value) => string` stays a valid `formatTick`.
- **FR16 — `fullNumber()` shows a number without compact notation.**
  `fullNumber(options?)` returns a `ChartValueFormat` that shows the unscaled
  magnitude of a number in standard notation, never in compact form, with the
  digits, decimal mark, and digit grouping of the locale that the returned
  function receives. In `en-US`, `1234567` reads `1,234,567` and `1234.5`
  reads `1,234.5`. `options` takes `minimumFractionDigits` and
  `maximumFractionDigits`. `fullNumber()` validates them when it is called:
  options that `Intl.NumberFormat` rejects throw its `RangeError` there. The
  fraction is rounded with the meaning and the defaults that
  `Intl.NumberFormat` gives these options for a plain number: the minimum
  defaults to 0, and the maximum defaults to the larger of 3 and the minimum.
  In `en-US`, `1234.5678` reads `1,234.568`, `1234.5` with
  `minimumFractionDigits: 2` reads `1,234.50`, and `1234.5678` with
  `minimumFractionDigits: 2` reads `1,234.568`. The returned function takes
  the locale as a required argument and has no host-locale fallback
  (`architecture:internationalization` INV9); Chart supplies the locale
  (FR4). The function converts a present value with `Number()`, except a
  blank string or a boolean (FR20). A finite
  result is formatted, and any other result shows `String(value)`. An
  exception that the conversion throws propagates (FR10).
- **FR17 — A time axis reads dates by default.** On a time axis
  (`module:Chart/timeScale`), a tick without `formatTick`, or whose
  `formatTick` returns `null` or `undefined`, shows date text for the tick
  instant. The text is the output of `Intl.DateTimeFormat` for the provider
  locale and calendar (FR4) and the axis timezone (`module:Chart/timeScale`
  FR5), with exactly the fields below and the locale's resolved hour cycle,
  which Chart does not override; the order and punctuation are the locale's.
  For example, `en-US` reads a midnight minute as `12:05 AM` and `en-GB` as
  `0:05`.
  - Granularity is the unit of the tick step (`module:Chart/timeScale` FR4):
    year steps give year; 1- and 3-month steps give month; 1- and 2-day and
    week steps give day; hour and minute steps give minute; second steps give
    second; millisecond steps give millisecond.
  - Fields and widths: year shows `year: 'numeric'`; month shows
    `month: 'short'`; day shows `month: 'short'` and `day: 'numeric'`; minute
    shows `hour: 'numeric'` and `minute: '2-digit'`; second adds
    `second: '2-digit'`; millisecond adds `fractionalSecondDigits: 3`.
  - Context: ticks are taken in ascending time order, also on a descending
    domain. The first retained tick also shows every larger date field: the
    year for month and day granularity, and `month: 'short'`,
    `day: 'numeric'` and the year for minute, second and millisecond
    granularity. Every later retained tick also shows the larger date fields
    that differ from the previous retained tick: the year when the year
    differs, and, for minute, second and millisecond granularity, the month
    and the day when the date differs.
  - Era: when a retained tick falls in a year before 1 in the Gregorian
    calendar, every year field on that axis also shows `era: 'short'`, so in
    `en-US` year −1 reads `2 BC` and year 2 reads `2 AD`.
  - Repeated wall time: when two retained ticks have the same calendar date
    and wall-clock time but different instants, as at a repeated hour when
    daylight saving time ends, each of them also shows
    `timeZoneName: 'shortOffset'`, such as `GMT-7`. Other retained ticks can
    read the same short text in different date groups, such as `6:00 AM` on
    two days. UTC repeats no wall-clock time, so this rule never applies on a
    time axis in UTC.
  - Other calendars: under a provider calendar other than `gregory`, every
    retained tick shows `year: 'numeric'`, `month: 'short'` and
    `day: 'numeric'` in that calendar, with the era where the locale shows
    one, plus the time fields of its granularity. The context rule does not
    apply; the repeated wall time rule does.
  - Density: a supplied `formatTick` is called at most once per generated tick in each axis fit. The calendar interval and edge rules of `module:Chart/timeScale` FR9 apply. Default context depends on the retained ticks in ascending time, even on a reversed axis. The fit accounts for the final wording, including context, offset and explicit truncation. The visible labels do not overlap within the estimate. Granularity follows the generated step, not the surviving label interval. No label fit changes scale, grid instants, pointer lookup, table headings or bar width. A default or custom tick may be omitted without dropping data. A shortened visible tick retains its unshortened text under `module:Chart/timeScale` FR9.
  - `truncate` applies once to the final wording. The tooltip heading and the table's x text follow FR22, and their values keep FR9. Other axes keep FR13 and FR15.
- **FR18 — A value that reads as zero has no minus sign.** `compactNumber`,
  `percent`, and the functions that `currency()` and `fullNumber()` return
  show no minus sign when a negative value rounds to zero at the digits that
  they show, and for negative zero (`-0`). In `en-US`, `-0.04` reads `0` with
  `compactNumber`, `-0.00004` reads `0%` with `percent`, `-0.0001` reads `$0`
  with `currency('$')`, and `-0.0004` reads `0` with `fullNumber()` and
  `0.00` with `minimumFractionDigits: 2`. A negative value that shows a
  non-zero digit keeps its sign: `-0.05` reads `-0.1` with `compactNumber`,
  and `-0.001` reads `-$0.001` with `currency('$')`. This holds in every
  locale, also where the locale's minus sign is not `-`, and on every surface
  that uses a built-in format: tooltip headings and rows, data-table row
  headers and cells, and axis ticks (FR5, FR6, FR15).
- **FR19 — `currency()` writes the full amount on request.** In place of a
  locale, `currency(symbol, options)` takes an options object. With
  `compact: false`, its function writes every amount in standard notation,
  never in compact form: the minus sign of a negative amount, then the symbol,
  then the unsigned amount as `fullNumber()` writes it (FR16), in the locale
  that FR11 resolves. Only with `compact: false`, `options` also takes FR16's
  `minimumFractionDigits` and `maximumFractionDigits`, with the same defaults
  and rounding, and `currency()` validates them when it is called. In `en-US`,
  `currency('$', {compact: false})` writes `1234567` as `$1,234,567` and
  `-1234.5` as `-$1,234.5`, and with `minimumFractionDigits: 2` it writes
  `1234.5` as `$1,234.50`. Without `compact: false`, an amount whose
  converted absolute value is at least 1,000 before display rounding reads in
  compact form, such as `$1.2M` or `-$1.2M`, and any other amount reads in
  standard notation, so calls without the option keep the text that FR12,
  FR18, and FR20 give. FR12 and FR18
  apply to the full form too, and a present value converts as FR16
  describes.
- **FR20 — The number built-ins defer a blank string or a boolean.**
  `compactNumber`, `percent`, and the functions that `currency()` and
  `fullNumber()` return treat a blank string and a primitive boolean as they
  treat `null` and `undefined` (FR12): they return `undefined`, and Chart
  then shows its default text in the tooltip and the data table (FR8). A
  blank string is a primitive string that `String.prototype.trim` reduces to
  `''`, such as `''`, a space, a tab, or a no-break space. These are the
  values that `module:Chart/xPlacement` calls a missing x. On an axis, only a
  band tick with a blank category reaches this rule, and it shows its
  category (FR13, FR15). In `en-US`, `''`, `' '`, `false`, and `true` read
  "No data" in the tooltip and the data table with each number built-in,
  never `0`, `1`, `0%`, `100%`, `$0`, or `$1`. The check reads the raw value,
  so a boxed value, an array, and a non-blank string convert as FR16
  describes: `'1234'` reads `1.2K` with `compactNumber`. A `BigInt` converts
  with `Number()` too. FR20 limit: that conversion can lose precision beyond
  the safe integer range, so `12345678901234567890n` reads
  `12,345,678,901,234,567,000` with `fullNumber()`. `shortDate` and
  `monthYear` show a blank string as given and a boolean as `String(value)`.

- **FR21 — The data summary uses the table's text.** A summary entry of
  `module:Chart/dataTable` FR3 writes each value (the range ends, the minimum
  and the maximum) with the text the replaced table's cell for that value
  would show, in the column the entry is named for (FR6, FR9 and FR14), and
  each place with the text of that row's x header, or a heatmap cell's column
  and row headers. Counts are numbers in the active locale. The words around
  them come from the message catalog.

- **FR22 — A time axis reads x values as dates by default.** On a time axis
  (`module:Chart/timeScale`) without `formatXValue`, the tooltip heading, the
  hidden table's row headers and the summary's places (FR21) show each present
  x that reads as an instant (`module:Chart/xPlacement` FR1, inside the Date
  range of `module:Chart/timeScale` FR2) as date text. The text is the output
  of `Intl.DateTimeFormat` for the provider locale and calendar (FR4) and the
  axis timezone (`module:Chart/timeScale` FR5), with the locale's resolved
  hour cycle, which Chart does not override. The summary's places use the
  same text as the row headers.
  - Granularity comes from the civil wall-clock date and time of every instant
    x of the chart's data in the axis timezone, whatever the tick step and the
    provider calendar: year when every such x falls at the start of a
    Gregorian year, month when every one falls at the start of a month, and
    day when every one falls at midnight. Otherwise it is minute, second or
    millisecond: the finest unit in which any such x has a nonzero value.
  - Fields and widths: every x shows `year: 'numeric'`. Month granularity adds
    `month: 'short'`; day granularity adds `month: 'short'` and
    `day: 'numeric'`; minute granularity adds the day fields, `hour: 'numeric'`
    and `minute: '2-digit'`; second granularity adds `second: '2-digit'`; and
    millisecond granularity adds `fractionalSecondDigits: 3`. Every x of a
    chart shows the same fields, apart from the offset of a repeated wall
    time, so in `en-US` a daily series reads `Jun 1, 2026`.
  - Era: under the `gregory` provider calendar, when any instant x falls in a
    year before 1, every x also shows `era: 'short'`.
  - Repeated wall time: an x whose calendar date and wall-clock time in the
    axis timezone equal those of another x at a different instant also shows
    `timeZoneName: 'shortOffset'`, such as `GMT-7`.
  - Other calendars: under a provider calendar other than `gregory`, every x
    shows `year: 'numeric'`, `month: 'short'` and `day: 'numeric'` in that
    calendar, with the era where the locale shows one, plus the time fields
    of its granularity.
  - Any other present x reads `String(value)` (FR9): Chart parses no date
    strings, and only a value that `module:Chart/xPlacement` FR1 converts to
    an instant in the Date range reads as a date. An empty x reads FR8's
    default text. A `formatXValue` replaces this default on every surface,
    and its result follows FR8: `null` or `undefined` reads FR8's default
    text, and a returned string, the empty string included, reads as given.
    A custom tooltip `render` receives the raw x.

### Platform support

- Supported feature/engine floor: the `Intl` and `Temporal` support that
  `architecture:internationalization` already requires.
- Unsupported behavior: a provider calendar that the runtime cannot show
  resolves to `gregory` (FR4).
- Browser evidence: not required. The outputs are text in the DOM, which the
  unit and accessibility tests in Verification read.

## Current-state impact

- `component:Chart` gains `formatXValue`, formats the hidden data table
  (FR6), and exposes `formatXValue` through `useChart()`.
- `component:ChartTooltip`'s default body formats its heading and rows, and
  `TooltipSeriesValue` gains `formattedValue` (FR5).
- The five primary SVG mark builders and `SeriesDef` gain `formatValue`
  (FR2).
  `ChartValueFormat` joins the package exports.
- `fullNumber` joins the built-in formatters and the package exports (FR16).
- The number built-ins write a value that reads as zero without a minus sign
  (FR18).
- `packages/core/locales/en.json` gains `@astryx.chart.noData` with a
  translator description (`architecture:internationalization` INV6).
- `component:ChartAxis` uses the shared default text for non-time continuous ticks
  without `formatTick` (FR13) and takes `formatTick` (FR15); its record's FR3
  defers to both. On a time axis it shows FR17's date text.
- The `Chart`, `ChartTooltip`, and `ChartAxis` consumer docs and the formatter
  docs show the declaration once, with a mixed-unit example and an
  empty-value example.
- `currency()` takes `compact: false` and the fraction-digit options of
  `fullNumber()` (FR19).
- The number built-ins defer a blank string or a boolean to the chart's
  default text (FR20).
- On a time axis without `formatXValue`, Chart's tooltip heading, hidden
  table row headers and summary places read x as dates (FR22), and the `Chart`
  and `ChartTooltip` consumer docs say so. On a time axis, the hidden table
  and its summary render once Chart has measured its width (FR4).

## Verification

| Contract | Verification                                                                                                                                                                                                                                                     | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1, FR2 | Type tests and mark builder unit tests                                                                                                                                                                                                                           | each listed builder with and without `formatValue`; each built-in formatter and `currency('$')` assigned without a wrapper; a custom `SeriesDef`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | a builder drops the option, a built-in formatter fails to type-check as a format, or a utility or WebGL mark accepts one                                                                                                                                                                                                                                                                                                                                                                                                       |
| FR3, FR5 | `ChartTooltip` tests with expected strings from platform `Intl`                                                                                                                                                                                                  | single and multiple series; mixed units; candlestick; custom `render`; a directly composed `ChartTooltip`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | the heading or a row shows the raw value, `formattedValue` differs from the shown text, or a raw argument changes                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR4      | Provider tests and a server/client render pair                                                                                                                                                                                                                   | no provider; `fr` locale; `persian` provider calendar; a calendar the runtime cannot show; a locale change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | a format receives the host locale, a calendar other than the resolved one, stale text after a provider change, or server and client text that differ                                                                                                                                                                                                                                                                                                                                                                           |
| FR6, FR7 | `Chart` accessibility tests that compare table cells with tooltip rows                                                                                                                                                                                           | every row of a small mixed-unit chart with empty values; two series that share a data key; the 100-cell limit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | a table cell differs from its tooltip row outside the shared-key exception, or a column uses a series other than the first that reads its key                                                                                                                                                                                                                                                                                                                                                                                  |
| FR8, FR9 | Focused tests for both surfaces, with the expected phrase read from the catalog                                                                                                                                                                                  | `null` and `undefined` with and without a format, for series and x values; formats that return `null`, `undefined`, and `''`; `fr` locale; `NaN` and `Infinity`; present values without a format                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | a format is skipped for an empty value, a nullish result or an unformatted empty value shows text other than the catalog phrase, `''` is replaced, or present unformatted output differs from `String(value)`                                                                                                                                                                                                                                                                                                                  |
| FR10     | Layout and pointer tests with a format that returns long text, and one that throws                                                                                                                                                                               | formatted and unformatted renders of the same data; a throwing format                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | scales, hover selection, or render-callback arguments change; a thrown error is swallowed; markup in the output is parsed                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR11     | `currency()` unit tests with expected strings from platform `Intl`                                                                                                                                                                                               | factory locale only; call-time locale only; both, with different locales; a one-argument call with a factory locale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | a call-time locale beats the factory locale, a call-time locale is ignored, or a one-argument call with a factory locale changes output                                                                                                                                                                                                                                                                                                                                                                                        |
| FR12     | Built-in formatter unit tests                                                                                                                                                                                                                                    | `null` and `undefined` into each built-in and the `currency()` and `fullNumber()` functions; present values                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | a built-in returns a string for an empty value, or its output for a present value changes outside FR18 and FR20                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR13     | `ChartAxis` tests; expected strings are `String(tick)` of the scale's d3 ticks                                                                                                                                                                                   | a year domain (2019–2025), a large domain (0–1,500,000), a negative domain (−20,000–20,000), a small-decimal domain (0–0.7), a band axis, an explicit `formatTick`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | a tick shows digit grouping, a typographic minus, or padded precision, differs from the tooltip text for the same value, a band label changes, or an explicit `formatTick` loses                                                                                                                                                                                                                                                                                                                                               |
| FR14     | `ChartTooltip` and `Chart` accessibility tests                                                                                                                                                                                                                   | a `heatmapGL` chart in cell mode; a heatmap table with a missing pair; a `streamGL` chart; each beside a `bar` series                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | a heatmap or `streamGL` column in the per-row table, a heatmap tooltip row outside cell mode, a heatmap table value other than `String(value)`, or missing-pair text other than "No data" fails                                                                                                                                                                                                                                                                                                                                |
| FR15     | `ChartAxis` tests and type tests, with expected strings from platform `Intl`                                                                                                                                                                                     | `formatTick` set to each built-in and to a custom `(value) => string`; `fr` locale; a format that returns `null`; with `truncate`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | a built-in fails to type-check or receives no locale, a nullish result shows text other than the default tick text, or `truncate` runs before the format                                                                                                                                                                                                                                                                                                                                                                       |
| FR16     | `fullNumber()` unit tests with literal `en-US` text and expected strings from platform `Intl`; type tests; a `Chart` test under an `InternationalizationProvider`                                                                                                | `en-US`, `de-DE`, and `fr-FR`; `1234567`, `1234.5`, `1234.5678`, and a negative value; each fraction-digit option alone and both, `1234.5678` with `minimumFractionDigits: 2` included; options that `Intl.NumberFormat` rejects, at the factory call; `NaN`, `Infinity`, `-Infinity`, non-numeric text, and a numeric string; a call without a locale; one `fullNumber()` result as `formatValue`, `formatXValue`, and `formatTick`, before and after a provider locale change                                                                                                                                                                                  | output in compact notation, a lost group separator, a fraction rounded other than the options say, a call-time locale ignored or stale after a provider change, rejected options accepted or rejected only at format time, a non-finite or non-numeric value changed, a call without a locale that type-checks, or the returned function failing to type-check as a format                                                                                                                                                     |
| FR17     | `ChartAxis` tests with expected strings from platform `Intl` for the named fields, calendar and timezone, under two process timezones                                                                                                                            | each granularity; a span across a year end; a day span across a month end; the first retained tick at minute granularity; context after thinning; a descending domain; `en-US`, `en-GB` and `fr` hour cycles; years −1 and 2; a repeated hour when daylight saving time ends, the same wall time on two days, an hour skipped when it starts, and a 45-minute offset; a thinned axis where a retained label gains the year, checking final contextual width and neighbor bounds; a `persian` provider calendar at day and minute granularity; a `formatTick` that returns `null` for some ticks, counting its calls; the tooltip and the table on the same chart | a tick that shows a field its granularity and context do not name or omits one they name, reads in another timezone or calendar, shows no offset on a repeated date and wall time or an offset elsewhere, a final label that overlaps within the estimate or differs from the stated context, overrides the hour cycle, calls `formatTick` more than once per generated tick in each axis fit, or a tooltip row or table body cell that changes, or a tooltip heading or table row header that differs from FR22's text, fails |
| FR18     | `compactNumber`, `percent`, `currency()`, and `fullNumber()` unit tests with literal `en-US` text and expected strings from platform `Intl` with `signDisplay: 'negative'`; a `Chart` test that reads one value in the tooltip, the data table, and an axis tick | `-0`; for each built-in, a negative value that rounds to zero and the negative value nearest it that keeps a non-zero digit; `fullNumber()` with `minimumFractionDigits: 2`; `currency()` with a factory locale and a call-time locale; `en-US`, `de-DE`, and `ar-EG`; `0` and a positive value                                                                                                                                                                                                                                                                                                                                                                  | a value that reads as zero shows a minus sign or a locale minus mark, a value with a non-zero shown digit loses its sign, or the text of `0` or a positive value changes                                                                                                                                                                                                                                                                                                                                                       |
| FR19     | `currency()` unit tests with literal `en-US` text and expected strings from platform `Intl`; type tests; a `Chart` test with a full-amount `formatValue` beside a compact `formatTick`                                                                           | `1234567`, `1234.5`, `-1234.5`, `999.9996`, and an amount that rounds to zero; each fraction-digit option alone and both; options that `Intl.NumberFormat` rejects, at the factory call; `de-DE` and `fr-FR` call-time locales; no options, a locale string, and `compact` set to `true`; `null`, `NaN`, and non-numeric text                                                                                                                                                                                                                                                                                                                                    | the full form shows compact notation, loses a group separator, rounds other than the options say, or puts the sign after the symbol; rejected options pass or fail only at format time; the compact default or a locale string call changes output; or an unsupported option key, or a fraction-digit option without `compact: false`, type-checks                                                                                                                                                                             |
| FR20     | Built-in formatter unit tests with literal `en-US` text; a `Chart` test with the expected phrase read from the catalog                                                                                                                                           | `''`, `' '`, a tab, a non-breaking space, `true`, and `false` into `compactNumber`, `percent`, `currency('$')`, and `fullNumber()`; `0`, `'0'`, `'1234'`, `new Boolean(true)`, `[5]`, and a `BigInt` beyond `Number.MAX_SAFE_INTEGER`; `shortDate` and `monthYear` with `''` and `true`; a chart row with a blank and a boolean value under a built-in format, in the tooltip and the data table                                                                                                                                                                                                                                                                 | a blank string or a boolean reads digits; `0`, `'0'`, a non-blank string, a boxed value, or an array reads the default text; or the output of `shortDate` or `monthYear` changes                                                                                                                                                                                                                                                                                                                                               |
| FR21     | `Chart` accessibility tests under an `InternationalizationProvider`: expected text written by hand from known inputs and literal formatter output, plus a check that each summary value equals the replaced table's cell text for the same point                 | a series-level `formatValue`; two series that read one key with different formatters; a WebGL dot series; a heatmap; `en-US` and one other locale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | a summary value or place that differs from the hand-written text, or from the table's text for the same point, fails                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR22     | `ChartTooltip` and `Chart` accessibility tests with expected strings from platform `Intl`, under two process timezones                                                                                                                                           | each granularity; an epoch-millisecond x; a non-instant x; a UTC axis with `Date`s at UTC midnight; a repeated hour when daylight saving time ends; a `persian` provider calendar; a `formatXValue`, including one that returns `null`; a custom `render`; the summary above 100 cells; a time chart with a start or end legend and an epoch-number x rendered on the server, then measured on the client in another process timezone, with a UTC axis as the control                                                                                                                                                                                            | an x that shows a field its granularity does not name or omits one it names, reads in another timezone or calendar, differs between the tooltip, the table and the summary, shows no offset on a repeated wall time, or replaces a `formatXValue` result, fails. Server HTML of a time chart that holds a hidden table, a summary or any default x text also fails.                                                                                                                                                            |

## Decision log

### DEC-1 — A series owns how its values read; the chart owns how x reads

**Reference:** `spec:AST-115/DEC-1`
**Decider:** `cixzhang`, `2026-11-11`

A series definition already owns its label and its color. Its unit belongs
with them. Charts that show two units, such as revenue bars beside a margin
line, are common, and each series carries its own unit. The x value belongs to
the chart that owns `xKey`. The names match Core's current `formatValue`
vocabulary for value display text. The format receives the provider locale and
calendar, so the built-in formatters work without a locale lookup at the
callsite.

Rejected: one chart-level value format, because a mixed-unit chart then needs
a format that switches on the data key.

### DEC-2 — Value formats and tick formats are separate props with one type

**Reference:** `spec:AST-115/DEC-2`
**Decider:** `cixzhang`, `2026-11-11`

Tick labels and value text answer different questions. A tick often wants a
coarse label (`$150K`), and a tooltip or table cell wants the value (`$152,300`).
A chart can have no axes or two value axes, and `Chart` does not read formats
out of its `axes` slot, so the tooltip and the table never take their text
from an axis. One `ChartValueFormat` type serves `formatValue`,
`formatXValue`, and `formatTick` (FR1, FR15), so one built-in or custom format
moves between the series, the chart, and an axis without a wrapper.

Rejected: deriving the tooltip and table text from the axis format.

### DEC-3 — `currency()` falls back to the call-time locale

**Reference:** `spec:AST-115/DEC-3`
**Decider:** `cixzhang`, `2026-11-11`

`currency(symbol)` is a built-in formatter that is a factory. Its
returned function uses the locale passed at call time when the factory got
none, so it works as a series format like the other built-ins (FR11).
Compatibility: a locale given to the factory still wins, so existing
axis calls of `currency('$', locale)` keep their output. A call
with no locale at all follows `architecture:internationalization` INV9, which
records its host default as a known conformance gap.

### DEC-4 — The caller formats empty values; otherwise one catalog phrase

**Reference:** `spec:AST-115/DEC-4`
**Decider:** `cixzhang`, `2026-11-11`

An empty value means different things in different products, such as "not
reported", "0", or "—". A series format receives it and chooses the text
(FR8). Without a format, both surfaces show one translated phrase, so a screen
reader user and a pointer user meet the same words for the same gap.

Rejected: hiding empty rows by default, because the hidden table cannot drop a
cell and the two surfaces must agree.

### DEC-5 — A nullish format result means the chart's default text

**Reference:** `spec:AST-115/DEC-5`
**Decider:** `cixzhang`, `2026-11-11`

A pure formatter has no translator, so it cannot return the localized "No
data" phrase. A format returns `null` or `undefined` to ask for it, and the
built-in formatters do so for every empty value (FR8, FR12). A missing value
then reads the same with a built-in format, with no format, and on both
surfaces. A caller who wants other text returns a string; the empty string
stays a deliberate blank.

Rejected: built-ins return the empty string, because a missing value would then
read differently with and without a built-in format.
Rejected: built-ins return `String(value)`, because the surfaces would show
`null` or `undefined` to people.

### DEC-6 — One default text for every value surface

**Reference:** `spec:AST-115/DEC-6`
**Decider:** `cixzhang`, `2026-11-11`

A person who reads `2019` in the tooltip reads `2019` on the axis, not
`2,019`. Without a declared format, ticks, tooltip rows, and table cells show
`String(value)` from one shared default (FR9, FR13); a tick on a time axis
reads dates instead (FR17, DEC-10), and so does the default text of an instant
x on a time axis in the tooltip heading and the table (FR22, DEC-14). The d3 ticks are clean
decimals, so the raw default shows no floating-point noise. A very small value
reads in exponent form, such as `5e-7`, the same on every surface. An
explicit `formatTick` still gives short axis labels beside exact values
(DEC-2).

Rejected: locale-aware defaults for numbers, because they group years as `2,025`.

### DEC-7 — Value formats cover the SVG marks

**Reference:** `spec:AST-115/DEC-7`
**Decider:** `cixzhang`, `2026-11-11`

The WebGL marks draw on a canvas and show values differently from the SVG
marks: a heatmap cell's value sets its color rather than a y position, a
stream's values live outside the chart data, and the dot marks draw no value
text on their canvas. They take no `formatValue`. A WebGL dot's row in
`ChartTooltip`, in the grouped card or as the dot that point mode picks, shows
its value without a format (FR9), and FR14 keeps a series without a value key out of the tooltip and the per-row
table, except the cell-mode row that `module:ChartTooltip/cellMode` FR5
defines and the heatmap tables FR14 adds; those show their values without a format too. A record that defines the WebGL marks' value
surfaces, these rows included, gives them the same `formatValue` option and
`ChartValueFormat` type, so every mark reads values one way.

Rejected: giving `dotGL` and `dotGLInteractive` a `formatValue` in this record,
which covers the SVG marks.

### DEC-8 — Format props are named `format<Thing>`

**Reference:** `spec:AST-115/DEC-8`
**Decider:** `cixzhang`, `2026-11-11`

A prop that turns a value into display text is named with the `format` verb
and the thing it formats: `formatValue`, `formatXValue`, and `formatTick`.
This follows the repository's `format*` verb for display text and Core's
`formatValue`, so one word order covers every format in the chart package.
Compatibility: the charts package is private, so the axis prop name is
outside the published compatibility promise (`spec:AST-017` FR2).

Rejected: keeping the axis prop as `tickFormat` beside `formatValue`, because
one format type would then have two word orders.

### DEC-9 — `fullNumber()` takes only fraction-digit options

**Reference:** `spec:AST-115/DEC-9`
**Decider:** `marie-lucas`, `2026-12-14`

A tooltip or a data-table cell often needs the unscaled value, such as
`1,234,567`, beside a compact axis tick (DEC-2). A common non-compact display
pattern in chart libraries is grouped standard notation with fraction digits
that the caller sets, so a column of values can read `1,234.50` and
`1,234.25` alike. `fullNumber()` gives that default and those two options,
and it rounds the fraction as `Intl.NumberFormat` does. The other number
styles have their own built-ins (`compactNumber`, `percent`, `currency()`),
and the words around a value come from the catalog (Non-goals), so no other
`Intl.NumberFormat` option is part of it. Like `currency()`, it is a factory,
so one name serves both the default and the configured format.

Rejected: the name `exactNumber`, because the fraction is rounded, to at most
three digits by default.

### DEC-10 — A time axis reads dates by default

**Reference:** `spec:AST-115/DEC-10`
**Decider:** `marie-lucas`, `2026-12-22`

A time axis (`module:Chart/timeScale`) exists to read dates, and
`String(value)` of a date reads as a long, timezone-labelled string such as
`Mon Jan 01 2024 00:00:00 GMT-0800`. So a tick on a time axis shows the date
fields its step needs, in the provider locale and calendar, and adds a larger
field only where it changes. DEC-6 holds for every other value: numbers,
series values in tooltip rows and table cells, and x values off a time axis
keep `String(value)`; DEC-14 gives an instant x on a time axis its default
date text. A caller who wants other
date text sets it on each surface: `formatTick` for the ticks and
`formatXValue` for the tooltip and the table.

Rejected: keeping `String(value)` on a time axis, because its ticks would be unreadable.

### DEC-11 — A value that reads as zero has no sign

**Reference:** `spec:AST-115/DEC-11`
**Decider:** `marie-lucas`, `2026-12-16`

A minus sign tells a reader that a value is below zero. When a built-in
rounds a small negative value to zero, the shown digits say zero and the sign
says below zero, so `-0` or `-0%` signals a loss while the text shows no
amount, and in a scanned column it reads apart from `0`. The built-ins let the
rounded text decide the sign and show such a value as zero (FR18). The raw
value stays negative wherever Chart passes it on (FR10). Compatibility: the
text changes only for `-0` and for negative values whose shown digits are all
zero; the charts package is private, so the change is outside the published
compatibility promise (`spec:AST-017` FR2).

Rejected: keeping the default of `Intl.NumberFormat`, which writes `-0`.

### DEC-12 — `currency()` takes `compact: false` for the full amount

**Reference:** `spec:AST-115/DEC-12`
**Decider:** `marie-lucas`, `2026-12-16`

A tooltip or a data-table cell often needs the full amount, such as
`$1,234,567`, beside a compact axis tick (DEC-2), and the compact default of
`currency()` cannot give it. `currency()` keeps that default, so existing
calls keep their text, and `compact: false` gives the full amount.
The fraction-digit options are those of `fullNumber()` (DEC-9), so the two
built-ins round a full amount alike. The options take the place of the
factory locale, because Chart supplies the locale at call time (FR4, FR11).
Compatibility: calls without the option keep the output that FR12, FR18,
and FR20 give.

Rejected: a separate full-amount currency built-in, because one currency
format then has two names.

### DEC-13 — A blank string or a boolean is not a number to show

**Reference:** `spec:AST-115/DEC-13`
**Decider:** `marie-lucas`, `2026-12-16`

Data exported from a spreadsheet or a form often holds a missing cell as an
empty string, and a flag column holds booleans. Converted with `Number()`,
these read `0` or `1`, so a gap or a flag reads as a measured value, while an
unstacked mark beside it draws no point. The number built-ins defer these
values to the chart's default text, which names the gap the same way on both
surfaces (DEC-4), and they use the set of missing values that x placement
uses (`module:Chart/xPlacement`), so a value that x placement treats as
missing also reads as missing in the tooltip and the table. Compatibility:
the text changes from digits to the default text for these values only. In
the types, a boolean argument gives `undefined` and a string argument gives
`string | undefined`, so a typed caller that assigns the result of a string
argument to a `string` handles `undefined`. The charts package is private, so
the change is outside the published compatibility promise (`spec:AST-017`
FR2).

Rejected: making these values empty for every chart (FR8), because that also
changes charts that use no built-in format.

### DEC-14 — A time axis reads its x values as dates by default

**Reference:** `spec:AST-115/DEC-14`
**Decider:** `marie-lucas`, `2026-12-28` ("Fix it everywhere"; "Show them after measuring")

On a time axis, x is an instant. `String(value)` reads a `Date` as a long,
timezone-labelled string in the viewer's local time, and an epoch number as a
count of milliseconds. Under a UTC axis, that local string can name a different
day than the axis for the same instant. So without `formatXValue`, the tooltip
heading, the table's row headers and the summary's places read each instant as
a date in the axis timezone, with the fields the chart's data needs. They agree
with each other and with the axis timezone. Series values keep DEC-6.

Time support is built into every chart, so this default ships with Chart on
every chart page, including pages without a time axis or without an axis at
all. The owner accepted that shared cost for readable dates without app
format code.

A date in the viewer's local timezone depends on the host that writes it. On a
time axis the hidden table and its summary therefore render once Chart has
measured its width, as the plot does (FR4): a server render writes no x text
to disagree with the client. A time chart with a start or end legend has no
hidden table until its page's scripts run.

Rejected: the fields of the tick step, because the table and the summary exist
without an axis and do not depend on an axis fit; the axis's own formatter
only when an axis is drawn, because the table's text would then depend on
whether an axis is drawn; UTC on the server and the first client render,
because a reader can meet UTC dates without a zone mark; and an FR4 exception,
because the server and client text would disagree.

## Open questions

None.
