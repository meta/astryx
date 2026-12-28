---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/dataTable
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas, cixzhang]
review_triggers: [accessibility, behavior]
verified_by: [packages/charts/src/Chart.test.tsx]
parent_component: component:Chart
references:
  [module:Chart/heatmapCells, spec:AST-115, architecture:internationalization]
---

# dataTable module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/charts/src/Chart.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                                                                                               |
| Behavior                | Each hidden table a chart has (its per-row table when a series adds a value column, and one per heatmap) is either the table, within 100 rendered cells, or a generated summary in its place: per value column, the point count, the value range, the minimum and maximum with where they occur, and the missing-value count. |
| End-user impact         | A screen-reader user gets each table's data or a summary of it.                                                                                                                                                                                                                                                               |
| Builder impact          | None.                                                                                                                                                                                                                                                                                                                         |
| Compatibility/readiness | Additive above the cap; unchanged within it, on the canary charts package.                                                                                                                                                                                                                                                    |
| Review checks           | Reject a table above 100 rendered cells; a table above the cap with no summary; a table shown with its own summary; a summary statistic that reads a non-finite or superseded value; summary text not from the message catalog; a summary that builds a heatmap's full grid or makes a pass per statistic.                    |
| Governing rules         | `module:Chart/heatmapCells` FR4 (the heatmap table's axes and pair resolution); `spec:AST-115` FR6, FR14 and FR21 (table and summary text); `architecture:internationalization` INV1a (catalog words).                                                                                                                        |

This table is a review projection; the body below is authoritative.

## Intent

A chart is an image, so its data needs a text alternative. A small table is a
good one; a large table costs render time on every data change and is hard to
read with a screen reader. This module owns when each hidden table is
rendered, when a summary stands in its place, and what the summary counts.

## Compatibility and migration

- Released default preserved: yes within the cap; no above it, where a summary
  is added.
- Compatibility class: additive.
- Migration decision: none needed.

## Ownership boundary

**Owns**

- Which hidden tables render, the 100-cell cap, and the summary that stands in
  for a table above it, with its statistics (FR1–FR4).

**Does not own / non-goals**

- The heatmap table's axes, pair resolution, captions and header
  associations, and the heatmap name a summary entry uses — owned by
  `module:Chart/heatmapCells` FR4 and its concepts.
- The per-row table's structure and the chart's name and description — owned
  by `component:Chart`.
- Value and missing-value text — owned by `spec:AST-115`.
- Series whose values do not come from the chart's data, such as `streamGL`,
  which add no column to any table.
- An on-demand "Show data table" control and a data download (not contracted).

## Public API and concepts

| Concept        | Closed values or states | Meaning                                                                                                                                                                                              | Default | Owner                    | Stability    |
| -------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------ | ------------ |
| rendered cells | —                       | Body cells a table would render: data rows times value columns for the per-row table; x categories, or time columns (`module:Chart/timeScale` FR11, FR12), times row categories for a heatmap table. | —       | `module:Chart/dataTable` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                     | Review state   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------- |
| FR1 | A hidden table MUST be rendered only when its rendered cells number at most 100. The per-row table and each heatmap table are counted and decided separately.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | DEC-1                                     | settled        |
| FR2 | Each hidden table MUST have exactly one representation: the table within the cap, or a generated summary in its place above it. A chart may hold a table for one and a summary for another, such as a small per-row table beside a large heatmap. A table with no rows or no value columns has neither.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-1                                     | settled        |
| FR3 | A summary MUST give one entry per value column of the table it replaces, named by that column's header; a heatmap summary has one entry, named by the series' heatmap name (`module:Chart/heatmapCells` concepts). Each entry gives the number of points, the value range, the minimum and the maximum each with where it occurs, and the number of missing values. For a per-row table, each data row is one point; its raw value takes part in the range and the extremes only when it is a finite number, and every other raw value counts as missing; formatting changes no count and no selected extreme; the place is the row's x text. For a heatmap, the points are the grid's cells (x categories, or on a time axis the columns of `module:Chart/timeScale` FR11 or FR12, times row categories); each cell's value is the one `module:Chart/heatmapCells` FR4 resolves (the last finite value for that pair, in data order); a cell with none is missing; superseded values take no part; and the place is the column and row texts. Ties name the first in data order among the values that take part. An entry with no finite value gives its point and missing counts only. | DEC-1; `module:Chart/timeScale` DEC-8     | human decision |
| FR4 | The summary's words MUST come from the message catalog, and each value and place MUST be the same text the replaced table's cell or header for it would show (`spec:AST-115` FR21).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `architecture:internationalization` INV1a | settled        |

### Performance and resources

- **PR1 — Bounded output.** A table renders at most 100 body cells. A summary
  renders a bounded number of nodes per entry, independent of the point count.
  Its statistics come from one pass over the data per table, and a heatmap
  summary does not build its full grid: its missing count is the grid size
  minus the cells with a resolved value.

## Accessibility contract

- **AR1 — Data or its summary.** Each hidden table with rows and value columns is exposed as the table within the cap or as its summary above it.
- AR1 gap: above the cap, individual values are not reachable as text.
- FR3 gap: a heatmap summary entry for an unlabeled heatmap is named by its series key, not by the heatmap name.

## Design relationships

| Anatomy or state   | Design requirement                                   | Representation authority | Module contract |
| ------------------ | ---------------------------------------------------- | ------------------------ | --------------- |
| hidden data region | visually hidden; per table, the table or its summary | DEC-1                    | FR1, FR2        |

## Parent and system relationships

- `module:Chart/heatmapCells` FR5 applies FR1's cap to a heatmap table.
- `spec:AST-115` FR21 formats the summary's values and places.
- `component:Chart` AR4 names this module as its large-data alternative.

## Verification map

| Contract | Verification                                                                     | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Mutation or failure expectation                                                                                                     |
| -------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `Chart` accessibility tests                                                      | 100 and 101 rendered cells for a one-column bar chart; 100 and 102 for a two-column line chart; a 10 × 10 and an 11 × 10 heatmap; a 10 × 10 and an 11 × 10 heatmap on a time axis                                                                                                                                                                                                                                                                                                               | a table above the cap, or none at the cap, fails                                                                                    |
| FR2      | `Chart` accessibility tests                                                      | a small per-row table beside a large heatmap, and the reverse; a large chart with no heatmap; an empty chart                                                                                                                                                                                                                                                                                                                                                                                    | a table above the cap with no summary, a table shown with its own summary, or a small table dropped because another is large, fails |
| FR3      | `Chart` accessibility tests with expected text written by hand from known inputs | ties for the minimum; negative values; `null`, `undefined`, a string, `NaN` and an infinity, each counted missing; a formatter that shows text for `null`; a formatter that returns `null` for a finite value; an entry with no finite value; two value columns; a candlestick's four columns; a sparse heatmap; one and two heatmaps without a label; a heatmap on a time axis with a missing pair at an existing column; a heatmap pair given twice, the later value smaller than every other | a wrong count, range, extreme or place, a superseded value in the extremes, or an unfilled cell not counted missing, fails          |
| FR4      | `Chart` tests under an `InternationalizationProvider`                            | `en-US` and one other locale; a custom `formatValue`                                                                                                                                                                                                                                                                                                                                                                                                                                            | text not from the catalog, or a value that differs from the table's text, fails                                                     |
| PR1      | source review; a test with a 10,000-point chart and a 200 × 200 heatmap          | node counts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | a table, a per-point node or a built grid above the cap fails                                                                       |

## Decision log

### DEC-1 — A small table, a summary above it

**Reference:** `module:Chart/dataTable/DEC-1`
**Decider:** `marie-lucas`, `2026-12-21`

The always-present hidden table stays at 100 rendered cells for every chart,
because its rendering cost grows with each cell on every data change, and a
large table is hard to read with a screen reader. Above the cap, a summary
keeps the table's principal values without a table that grows with the data.

Rejected: a higher cap, because the cost grows with the data while the table gets harder to read.

## Open questions

None.

## Content boundary

This record does not duplicate the heatmap table's layout, the per-row
table's structure or the value text rules.
