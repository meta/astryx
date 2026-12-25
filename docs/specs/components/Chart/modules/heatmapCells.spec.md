---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/heatmapCells
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas, cixzhang]
review_triggers: [behavior, accessibility]
verified_by: [packages/charts/src/Chart.test.tsx]
parent_component: component:Chart
references:
  [
    module:ChartTooltip/cellMode,
    module:Chart/dataTable,
    module:Chart/timeScale,
    spec:AST-115,
    architecture:internationalization,
  ]
---

# heatmapCells module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/marks/heatmapGL.tsx",
    "packages/charts/src/marks/heatmapHook.ts",
    "packages/charts/src/Chart.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Behavior                | `heatmapGL` paints a cell for each data row with a finite value, 0 included, in its color. A row whose value is missing or non-finite paints nothing, so a pair with no finite row stays empty. The automatic color domain reads finite values only. A heatmap whose grid has at most 100 cells also gets its own hidden data table, one row per x category, or per column on a time axis, and one column per row category.                                                                                                                                                                                           |
| End-user impact         | A missing value reads as missing, not as a measured 0, and the empty cell agrees with the tooltip's "No data". Screen-reader users get the values of a small heatmap in a table. An unlabeled heatmap's table caption and summary read a localized "Heatmap", or "Heatmap 1", "Heatmap 2" on a chart with several heatmaps, instead of a code identifier.                                                                                                                                                                                                                                                             |
| Builder impact          | None. Data with missing values needs no workaround.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Compatibility/readiness | A changed default for a chart with missing heatmap values, and for the caption and summary name of a heatmap without a label, on the canary charts package. The name needs two Core catalog messages (DEC-3).                                                                                                                                                                                                                                                                                                                                                                                                         |
| Review checks           | Reject a missing or non-finite value painted in any ramp color, or one that erases a finite cell of the same pair; a finite value, 0 included, that loses its cell; a non-finite value in the automatic domain; a heatmap table above the cell limit, or a missing one below it; wrong header associations; a caption or summary entry that names the heatmap other than by its heatmap name; a series key, a number on a chart's only heatmap, numbering out of series order, or, in an unlabeled heatmap's name, text that ignores a supplied translation for the provider locale or a number not formatted for it. |
| Governing rules         | `module:ChartTooltip/cellMode` FR5 (a missing cell reads "No data"); `spec:AST-115` FR6 and FR14 (the heatmap table's text); `architecture:internationalization` INV1a (catalog words).                                                                                                                                                                                                                                                                                                                                                                                                                               |

This table is a review projection; the body below is authoritative.

## Intent

A heatmap encodes a value as a color, so every painted cell claims a value. A
cell with no value must not claim one, and the values must also be available
as text. This module owns which data rows `heatmapGL` paints, how its automatic
color domain is found, and the structure of its hidden data table.

## Compatibility and migration

- Released default preserved: no for rows whose value is missing or
  non-finite; yes for the paint and the values of every finite row. The
  caption and summary name of a heatmap without a label changes (DEC-3).
- Compatibility class: a changed default on the canary charts package.
- Migration decision: none needed for callers; DEC-3 decides the name change, and a label still names a heatmap.

## Ownership boundary

**Owns**

- Which rows `heatmapGL` paints, and its automatic color domain (FR1–FR3).
- A heatmap table's axes, pair resolution, captions and header associations, and the heatmap name that its caption and the chart's summary use (FR4); FR5 applies the cap that `module:Chart/dataTable` owns.

**Does not own / non-goals**

- Cell geometry, band scales and the color ramp itself. Column and interval geometry on a time axis — owned by `module:Chart/timeScale` FR11 and FR12.
- A visible treatment for missing cells, such as a hatch or an outline.
- The tooltip — owned by `module:ChartTooltip/cellMode`.
- The text in the heatmap table's cells and row headers — owned by
  `spec:AST-115` FR6 and FR14.
- Series names in other accessible text: the per-row table's column headers and summary names, the chart's generated accessible name, and the legend's text — outside this record.
- The ordinary per-row table's structure — owned by `component:Chart`. Table eligibility and the summary above the cap — owned by `module:Chart/dataTable`.

## Public API and concepts

| Concept       | Closed values or states                                              | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Default | Owner                       | Stability    |
| ------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------- | ------------ |
| missing value | `null`, `undefined`, a non-number, `NaN`, `Infinity`, `-Infinity`    | A row value that is not a finite number.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | —       | `module:Chart/heatmapCells` | experimental |
| heatmap name  | the series' label; without a label, a localized generic name (DEC-3) | The name that a heatmap's table caption and summary entry use. Without a label, a chart's only heatmap is named by `@astryx.chart.heatmapName` (en: `Heatmap`); on a chart with several heatmaps, each is named by `@astryx.chart.heatmapNameNumbered` (en: `Heatmap {position, number}`), where `position` is its place, from 1, in series order among all the chart's built-in `heatmapGL` primary series, labeled ones included, so a heatmap's number is its position. A chart's only heatmap is the one built-in `heatmapGL` primary series it has. | —       | `module:Chart/heatmapCells` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                        | Review state   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | -------------- |
| FR1 | `heatmapGL` MUST paint nothing for a row whose value is missing (see Concepts). Such a row adds no geometry and does not erase another row's cell. A pair with no finite row in the series stays empty, so the plot background, or another series, shows through there.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-1                                        | settled        |
| FR2 | `heatmapGL` MUST paint a cell for every row with a finite value, 0 included, at its place and in the ramp color for that value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-1                                        | settled        |
| FR3 | With no `domain` prop, the color domain MUST be the minimum and maximum of the finite values. With no finite value, it is `[0, 1]`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | existing behavior                            | settled        |
| FR4 | When the chart has both band scales, or a row band scale on a time axis, each built-in `heatmapGL` primary series MUST add its own table to the chart's hidden data table, after the per-row table. Its rows are the categories of the chart's x band scale, in the scale's order, and its columns are the categories of the chart's row band scale, in the scale's order: the scales the mark paints against. On a time axis with a row band scale, its rows are instead the columns of `module:Chart/timeScale` FR11 or, with an `interval`, FR12, in ascending time, each headed by the x text of the column's x value. The first cell of each row is a row header; each column has a column header; the caption names the chart and the series' heatmap name (see Concepts). Each body cell holds the value of the series' last finite row for that pair, in data order, or reads as a missing pair. | DEC-2, DEC-3; `module:Chart/timeScale` DEC-8 | human decision |
| FR5 | A heatmap table MUST be rendered only within the cap of `module:Chart/dataTable` FR1, counting its grid (x categories, or time columns, times row categories); above it, the chart's summary covers the heatmap (`module:Chart/dataTable` FR2). When no other primary series adds a column to the per-row table, that table is left out.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-2; `module:Chart/timeScale` DEC-8        | human decision |

### Performance and resources

- **PR1 — Bounded work.** The paint pass skips a missing row in the loop that
  already visits every row. A heatmap table renders at most 100 body cells per series (FR5); resolving
  duplicate rows reads each data row once.

## Accessibility contract

- **AR1 — Missing is said in text.** The heatmap table names a missing pair
  "No data" (FR4, `spec:AST-115` FR14), and on a one-heatmap chart the tooltip
  does too (`module:ChartTooltip/cellMode` FR5). The empty cell is not the only
  cue.
- **AR2 — Small heatmaps have a table.** A heatmap within FR5's limit has a
  table that a screen reader reads with its row and column headers.
- **AR3 — A heatmap has a readable name.** A heatmap's table caption and summary entry name it by its label or, without one, by the generic name of the Concepts table, resolved through the message catalog for the provider locale, with its fallback to shipped English (`architecture:internationalization` INV1a, INV5). The default, unmodified `heatmapGL` factory output has no label, so it reads that generic name, never its series key.
- AR2 gap: a heatmap above the limit has no table; the chart's summary gives its point count, range, extremes with their cells, and missing count (`module:Chart/dataTable` FR2, FR3).
- FR4 gap: the caption of an unlabeled heatmap's table names the series key, not the generic heatmap name of the Concepts table.
- AR3 gap: an unlabeled heatmap's table caption and summary entry read its series key, not the generic heatmap name.

## Design relationships

| Anatomy or state | Design requirement               | Representation authority | Module contract |
| ---------------- | -------------------------------- | ------------------------ | --------------- |
| missing cell     | empty; the plot background shows | DEC-1                    | FR1             |

## Parent and system relationships

- `module:ChartTooltip/cellMode` FR5 resolves a missing value to `null`, so the
  card says "No data" over the empty cell.
- `packages/charts/src/marks/heatmapHook.ts` is the realm slot that the
  `heatmapGL()` factory fills. Chart and ChartTooltip find a chart's built-in
  heatmaps, and run heatmap code, only through it, so a chart without a
  heatmap ships none of that code.

## Verification map

| Contract | Verification                                                                     | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Mutation or failure expectation                                                                                                                                                                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1      | mark tests over a recording WebGL context; real-Chromium capture, light and dark | `null`; `undefined`; a string; `NaN`; `Infinity`; a missing value beside a 0; a finite row and a missing row for one pair                                                                                                                                                                                                                                                                                                                                                    | any painted cell for a missing value fails                                                                                                                                                                                                                                                                               |
| FR2      | mark tests                                                                       | 0; a negative value; the domain ends                                                                                                                                                                                                                                                                                                                                                                                                                                         | a finite value without its cell or color fails                                                                                                                                                                                                                                                                           |
| FR3      | mark tests                                                                       | only finite values; finite and missing values; no finite value                                                                                                                                                                                                                                                                                                                                                                                                               | a non-finite value in the domain fails                                                                                                                                                                                                                                                                                   |
| FR4      | `Chart` accessibility tests                                                      | one heatmap; a missing pair; a duplicate pair; two heatmaps with captions; one unlabeled heatmap; two unlabeled heatmaps; a labeled heatmap before an unlabeled one; a provider locale with both messages translated; a provider locale with no translation for them, which falls back to shipped English; a heatmap beside a `bar`; header associations; a heatmap on a time axis with rows out of time order; a heatmap with `interval: 'month'` and two rows in one month | a missing table, a header not associated with its cells, a duplicate resolved to other than the last finite row, a series key in an unlabeled heatmap's name, a supplied translation ignored, a number not formatted for the provider locale, a number on a chart's only heatmap, or numbering out of series order fails |
| FR5      | `Chart` accessibility tests                                                      | a 10 by 10 grid; a 10 by 11 grid; a heatmap alone; a heatmap beside a `bar`                                                                                                                                                                                                                                                                                                                                                                                                  | a table above the limit, a missing table at the limit, or an empty per-row table fails                                                                                                                                                                                                                                   |

## Decision log

### DEC-1 — A missing value leaves its cell empty

**Reference:** `module:Chart/heatmapCells/DEC-1`
**Decider:** `marie-lucas`, `2026-12-21`

A missing value leaves its cell empty, so the plot shows through. A visible
treatment beyond empty stays out of this record.

Rejected: painting a missing value in the color of 0, because it then reads as a measured 0.

### DEC-2 — A small heatmap's values are a table

**Reference:** `module:Chart/heatmapCells/DEC-2`
**Decider:** `marie-lucas`, `2026-12-21`

A heatmap's values go into the hidden data table, laid out as the heatmap is:
rows by x category and columns by row category, so each value is read with the
column and row it belongs to. A full grid grows with the product of its categories, so it counts its cells against the cap of `module:Chart/dataTable`.

Rejected: one table cell per data row, because a reader would hear the x and row texts repeated on every cell.

### DEC-3 — An unlabeled heatmap is called "Heatmap"

**Reference:** `module:Chart/heatmapCells/DEC-3`
**Decider:** `marie-lucas`, `2026-12-23`

A heatmap without a label needs a name a screen reader can read in any
locale, and its series key is a code identifier. So it takes a localized
generic name: "Heatmap" on a chart with one heatmap, and "Heatmap 1",
"Heatmap 2" in series order on a chart with several, so each table and
summary entry stays distinct. Every heatmap of the chart counts toward that
number, labeled ones included, so a heatmap's number is its position and does
not change when another heatmap gains or loses a label. A label still names
the heatmap.

Rejected: the chart's accessible name, because the caption would name the chart twice and an untitled chart's generated name can itself contain the key.

## Open questions

None.

## Content boundary

This record does not duplicate the tooltip's or the data table's text rules.
