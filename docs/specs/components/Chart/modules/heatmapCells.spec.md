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
references: [module:ChartTooltip/cellMode, module:Chart/dataTable, spec:AST-115]
---

# heatmapCells module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/marks/heatmapGL.tsx",
    "packages/charts/src/Chart.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                                                                                                                                                               |
| Behavior                | `heatmapGL` paints a cell for each data row with a finite value, 0 included, in its color. A row whose value is missing or non-finite paints nothing, so a pair with no finite row stays empty. The automatic color domain reads finite values only. A heatmap whose grid has at most 100 cells also gets its own hidden data table, one row per x category and one column per row category.  |
| End-user impact         | A missing value reads as missing, not as a measured 0, and the empty cell agrees with the tooltip's "No data". Screen-reader users get the values of a small heatmap in a table. An unlabeled heatmap's table caption and summary read its series key, such as `heatmap-v` (OQ1).                                                                                                             |
| Builder impact          | None. Data with missing values needs no workaround.                                                                                                                                                                                                                                                                                                                                           |
| Compatibility/readiness | A changed default for a chart with missing heatmap values, on the canary charts package.                                                                                                                                                                                                                                                                                                      |
| Review checks           | Reject a missing or non-finite value painted in any ramp color, or one that erases a finite cell of the same pair; a finite value, 0 included, that loses its cell; a non-finite value in the automatic domain; a heatmap table above the cell limit, or a missing one below it; wrong header associations; a caption or summary entry that names the heatmap other than by its heatmap name. |
| Governing rules         | `module:ChartTooltip/cellMode` FR5 (a missing cell reads "No data"); `spec:AST-115` FR6 and FR14 (the heatmap table's text).                                                                                                                                                                                                                                                                  |

This table is a review projection; the body below is authoritative.

## Intent

A heatmap encodes a value as a color, so every painted cell claims a value. A
cell with no value must not claim one, and the values must also be available
as text. This module owns which data rows `heatmapGL` paints, how its automatic
color domain is found, and the structure of its hidden data table.

## Compatibility and migration

- Released default preserved: no for rows whose value is missing or
  non-finite; yes for every finite value.
- Compatibility class: a changed default on the canary charts package.
- Migration decision: none needed.

## Ownership boundary

**Owns**

- Which rows `heatmapGL` paints, and its automatic color domain (FR1–FR3).
- A heatmap table's axes, pair resolution, captions and header associations, and the heatmap name that its caption and the chart's summary use (FR4); FR5 applies the cap that `module:Chart/dataTable` owns.

**Does not own / non-goals**

- Cell geometry, band scales and the color ramp itself.
- A visible treatment for missing cells, such as a hatch or an outline.
- The tooltip — owned by `module:ChartTooltip/cellMode`.
- The text in the heatmap table's cells and row headers — owned by
  `spec:AST-115` FR6 and FR14.
- The ordinary per-row table's structure — owned by `component:Chart`. Table eligibility and the summary above the cap — owned by `module:Chart/dataTable`.

## Public API and concepts

| Concept       | Closed values or states                                           | Meaning                                                        | Default | Owner                       | Stability    |
| ------------- | ----------------------------------------------------------------- | -------------------------------------------------------------- | ------- | --------------------------- | ------------ |
| missing value | `null`, `undefined`, a non-number, `NaN`, `Infinity`, `-Infinity` | A row value that is not a finite number.                       | —       | `module:Chart/heatmapCells` | experimental |
| heatmap name  | the series' label; without a label, its key (OQ1)                 | The name that a heatmap's table caption and summary entry use. | —       | `module:Chart/heatmapCells` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis             | Review state |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------ |
| FR1 | `heatmapGL` MUST paint nothing for a row whose value is missing (see Concepts). Such a row adds no geometry and does not erase another row's cell. A pair with no finite row in the series stays empty, so the plot background, or another series, shows through there.                                                                                                                                                                                                                                                                                                                                                                                  | DEC-1             | settled      |
| FR2 | `heatmapGL` MUST paint a cell for every row with a finite value, 0 included, at its place and in the ramp color for that value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-1             | settled      |
| FR3 | With no `domain` prop, the color domain MUST be the minimum and maximum of the finite values. With no finite value, it is `[0, 1]`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | existing behavior | settled      |
| FR4 | When the chart has both band scales, each built-in `heatmapGL` primary series MUST add its own table to the chart's hidden data table, after the per-row table. Its rows are the categories of the chart's x band scale, in the scale's order, and its columns are the categories of the chart's row band scale, in the scale's order: the scales the mark paints against. The first cell of each row is a row header; each column has a column header; the caption names the chart and the series' heatmap name (see Concepts). Each body cell holds the value of the series' last finite row for that pair, in data order, or reads as a missing pair. | DEC-2             | settled      |
| FR5 | A heatmap table MUST be rendered only within the cap of `module:Chart/dataTable` FR1, counting its grid (x categories times row categories); above it, the chart's summary covers the heatmap (`module:Chart/dataTable` FR2). When no other primary series adds a column to the per-row table, that table is left out.                                                                                                                                                                                                                                                                                                                                   | DEC-2             | settled      |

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
- AR2 gap: the heatmap name of a series without a label is its key, such as `heatmap-v` for `valueKey: 'v'`: a code identifier in no locale, which a screen reader reads in the table caption and in the summary entry (OQ1). The `heatmapGL` factory takes no label option, so its default, unmodified output goes by its key.
- AR2 gap: a heatmap above the limit has no table; the chart's summary gives its point count, range, extremes with their cells, and missing count (`module:Chart/dataTable` FR2, FR3).

## Design relationships

| Anatomy or state | Design requirement               | Representation authority | Module contract |
| ---------------- | -------------------------------- | ------------------------ | --------------- |
| missing cell     | empty; the plot background shows | DEC-1                    | FR1             |

## Parent and system relationships

- `module:ChartTooltip/cellMode` FR5 resolves a missing value to `null`, so the
  card says "No data" over the empty cell.

## Verification map

| Contract | Verification                                                                     | Representative states                                                                                                                                            | Mutation or failure expectation                                                                                          |
| -------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| FR1      | mark tests over a recording WebGL context; real-Chromium capture, light and dark | `null`; `undefined`; a string; `NaN`; `Infinity`; a missing value beside a 0; a finite row and a missing row for one pair                                        | any painted cell for a missing value fails                                                                               |
| FR2      | mark tests                                                                       | 0; a negative value; the domain ends                                                                                                                             | a finite value without its cell or color fails                                                                           |
| FR3      | mark tests                                                                       | only finite values; finite and missing values; no finite value                                                                                                   | a non-finite value in the domain fails                                                                                   |
| FR4      | `Chart` accessibility tests                                                      | one heatmap; a missing pair; a duplicate pair; two heatmaps with captions; a heatmap with a label and one without; a heatmap beside a `bar`; header associations | a missing table, a header not associated with its cells, or a duplicate resolved to other than the last finite row fails |
| FR5      | `Chart` accessibility tests                                                      | a 10 by 10 grid; a 10 by 11 grid; a heatmap alone; a heatmap beside a `bar`                                                                                      | a table above the limit, a missing table at the limit, or an empty per-row table fails                                   |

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

## Open questions

- **OQ1 — The name of an unlabeled heatmap.** (`human-design`) What does a heatmap without a series label go by in its table caption and summary entry? (a) A localized generic name with its position among the chart's heatmaps, such as "Heatmap 1" and "Heatmap 2"; this needs one new message in the Core message catalog. (b) The chart's accessible name, for a chart with one heatmap; a chart with two unlabeled heatmaps still needs another rule, and the caption then names the chart twice; a chart without a title has a generated name that can itself contain the key. (c) Its series key, the heatmap name that the Concepts table states.

## Content boundary

This record does not duplicate the tooltip's or the data table's text rules.
