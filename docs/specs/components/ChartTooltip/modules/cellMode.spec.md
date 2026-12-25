---
schema_version: 3
template_version: 4
kind: module
id: module:ChartTooltip/cellMode
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas, cixzhang]
review_triggers:
  [
    public-api,
    behavior,
    interaction,
    layout,
    theming,
    accessibility,
    react-runtime,
  ]
verified_by:
  [
    packages/charts/src/ChartTooltip.test.tsx,
    apps/storybook/stories/charts/WebGL.stories.tsx,
  ]
parent_component: component:ChartTooltip
references:
  [
    module:ChartTooltip/pointMode,
    module:ChartTooltip/groupedPlacement,
    module:ChartTooltip/touchInput,
    module:ChartTooltip/hoverTint,
    module:Chart/heatmapCells,
    module:Chart/timeScale,
    spec:AST-027,
    spec:AST-115,
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:theme-tokens,
  ]
---

# cellMode module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/ChartTooltip.tsx",
    "packages/charts/src/tooltip.ts",
    "packages/charts/src/pointPick.ts",
    "packages/charts/src/marks/heatmapGL.tsx",
    "packages/charts/src/marks/heatmapHook.ts",
    "packages/charts/src/cardPlacement.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No new prop or field. In cell mode, `ChartTooltip`'s `render(xValue, rows)` receives the hovered column's category value and one row for the hovered cell.                                                                                                                                                                                                                                                                                                                   |
| Behavior                | On a chart whose only primary series is one built-in `heatmapGL` with its row band scale and a band x scale or the columns of a time axis, `ChartTooltip` describes the one cell whose steps hold the pointer, filled or missing. The cell gets a hover tint, and the chart draws no crosshair and no hover dot. The card names the column and the row, and shows the value or "No data".                                                                                    |
| End-user impact         | People who hover a heatmap see which cell they point at and what it holds. A missing cell reads "No data". No crosshair or dot marks a position, because a heatmap encodes none.                                                                                                                                                                                                                                                                                             |
| Builder impact          | A custom `render` in cell mode receives one row: the hovered cell.                                                                                                                                                                                                                                                                                                                                                                                                           |
| Compatibility/readiness | A changed default for a chart whose only primary series is one heatmap and that shows a tooltip, on the canary charts package. Amends `module:ChartTooltip/pointMode` FR1, `spec:AST-115` FR14 and DEC-7, and the draft parent's FR4 and FR5 (DEC-1). The tint follows `module:ChartTooltip/hoverTint` (DEC-2). Touch activation follows `module:ChartTooltip/touchInput`. Charts with a heatmap that are not in cell mode lose their crosshair, hover dot and band (DEC-3). |
| Review checks           | Reject a crosshair or hover dot in cell mode; a pick that skips missing cells or leaves a gap unselected; a tint in the step box instead of the paint box, under the canvas, or drawn by the mark; a card that names only the column; a card that keeps a stale value after a data change; pointer handling in an Effect. Also reject a card anchored to the plot top instead of the cell, and any position marker on a chart that contains a heatmap.                       |
| Governing rules         | `module:ChartTooltip/pointMode` FR8 (the tooltip is the only hover renderer); `module:ChartTooltip/groupedPlacement` FR2–FR4 (fit policy and clamp); `spec:AST-027` FR7 and FR8 (the card is a Layer in the top layer); `spec:AST-115` FR8 and FR9 (value text); `architecture:theme-tokens` INV10 (overlay states).                                                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

A heatmap answers "what is in this cell?", so its tooltip describes one cell:
the cell under the pointer. A heatmap encodes no x position to follow and no y
value to mark, so a crosshair and a hover dot carry no meaning on it. This
module owns the cell mode of `ChartTooltip`: when it applies, which cell it
picks, how it marks that cell, and what the card shows.

Cell mode applies to a chart whose only primary series is one built-in
`heatmapGL`. A chart with a second heatmap or another primary series keeps the
x-group mode, without position markers (FR8). What the mark paints for a
missing value belongs to `module:Chart/heatmapCells`; this module tints the
missing cell's box. Keyboard access to cells is uncontracted.

## Compatibility and migration

- Released default preserved: no. The charts package ships only under the
  canary tag.
- Compatibility class: a changed default for a chart that contains a heatmap
  and shows a tooltip: cell mode on a one-heatmap chart (FR1–FR7), and no
  crosshair, dot or band on any other chart with a heatmap (FR8). No change for
  a chart without a heatmap.
- Migration decision: DEC-1.

## Ownership boundary

**Owns**

- The cell mode's activation, pick, hover tint, default card content,
  lifecycle, and its card's anchor and placement policy (FR1–FR7).
- Which indicators a non-cell-mode chart with a heatmap draws (FR8).

**Does not own / non-goals**

- Card chrome, Layer promotion and dismissal — owned by `component:ChartTooltip`
  and `spec:AST-027`.
- The card gap, viewport margin and horizontal fit and clamp primitives —
  owned by `module:ChartTooltip/groupedPlacement`; FR7 reuses them.
- The hidden data table — owned by `module:Chart/heatmapCells` and
  `spec:AST-115`.
- Value text — owned by `spec:AST-115`; a heatmap value shows without a format
  (FR9 there).
- Cell geometry and color — owned by the `heatmapGL` mark, and on a time axis the column geometry by `module:Chart/timeScale` FR11 and FR12; what is painted
  for a missing value — owned by `module:Chart/heatmapCells`. This module reads the band steps and the cell gap the mark
  uses.

## Public API and concepts

| Concept      | Closed values or states                                                                                                              | Meaning                                                                | Default       | Owner                          | Stability    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ------------- | ------------------------------ | ------------ |
| cell mode    | active or inactive                                                                                                                   | The tooltip describes one heatmap cell instead of an x group.          | active by FR1 | `module:ChartTooltip/cellMode` | experimental |
| step         | per axis: the band step centered on its band; on a time axis, a column's slot or interval span (`module:Chart/timeScale` FR11, FR12) | The area that selects a column or a row, cell gap included.            | —             | `module:ChartTooltip/cellMode` | experimental |
| paint box    | the column step by the row step, less the cell gap                                                                                   | The box the mark paints a filled cell in.                              | —             | `heatmapGL`                    | experimental |
| hovered cell | a column and row pair, or none                                                                                                       | The pair whose column step and row step hold the pointer (FR2).        | none          | `module:ChartTooltip/cellMode` | experimental |
| missing cell | a pair that no data row fills with a finite number                                                                                   | A pair of an existing column and an existing row with no finite value. | —             | `module:ChartTooltip/cellMode` | experimental |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Basis                                                             | Draft review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------ |
| FR1 | `ChartTooltip` MUST use cell mode when the chart's only primary series is a series from the built-in `heatmapGL` factory and the chart has the scales the mark needs: a row band scale and either a band x scale or a time axis, whose columns `module:Chart/timeScale` FR11 defines, or FR12 for a heatmap with an `interval`. Otherwise, a chart that contains a heatmap uses the x-group mode. Mouse moves and pen moves without contact select a cell. Touch input and pen moves in contact use cell mode too, with the activation that `module:ChartTooltip/touchInput` gives them. Every other chart keeps the mode that `module:ChartTooltip/pointMode` FR1 gives it. The mode reads the chart's own series. No prop selects it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-1; `module:Chart/timeScale` DEC-8, DEC-11                     | human decision     |
| FR2 | In cell mode, the hovered cell MUST be the pair whose column step and row step hold the pointer. A pointer in a cell gap selects the cell whose step holds it. A position on a shared step boundary belongs to the later step. On a time axis, a column step is that column's slot or, with an `interval`, its interval span (`module:Chart/timeScale` FR12), so a pointer over an absent period or an empty interval hovers no cell. Every pair of an existing column and an existing row counts, filled or missing. A pointer outside every step hovers no cell.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | DEC-1; `module:Chart/timeScale` DEC-8                             | human decision     |
| FR3 | In cell mode, `ChartTooltip` MUST draw no crosshair, no band highlight and no hover dot.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | DEC-1                                                             | human decision     |
| FR4 | In cell mode with `hoverIndicator` enabled, `ChartTooltip` MUST draw one tint rectangle for the hovered cell, in its paint box, above the heatmap's canvas, in the hover tint of `module:ChartTooltip/hoverTint` FR2. A missing cell gets the same tint. With `hoverIndicator={false}`, no tint draws.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-1, DEC-2; pointMode FR8                                       | human decision     |
| FR5 | In cell mode, the card MUST describe the hovered pair with one row: `key` is the series key; `label` is the row's category text; `color` is the series color; `type` is `heatmapGL`; `value` is the cell's value, or `null` for a missing cell; `formattedValue` is the value text that `spec:AST-115` gives that value, so a missing cell reads the catalog's "No data" text. When several data rows name one pair, the last row in data order whose value is a finite number supplies the value. The default card shows the column's x text as its heading, then the row without a swatch. A custom `render` receives the column's category value and that one row. On a time axis, the column's value is its x value under `module:Chart/timeScale` FR11 or, with an `interval`, FR12: the interval start.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `spec:AST-115` FR8, FR9; DEC-1; `module:Chart/timeScale` DEC-11   | human decision     |
| FR6 | In cell mode, a pointer outside every step, leaving the plot with a hover selection, a cancelled pointer, or a data or layout change that removes the hovered pair MUST close the card and remove the tint. After a touch or pen-contact lift, the selection stays and ends as `module:ChartTooltip/touchInput` FR3–FR5 state. A move within one cell's steps MUST NOT reopen, move or redraw them. A data change that keeps the pair MUST update the card's row in place. Present content followed by present content keeps the card open. A custom `render` that returns `null` closes the card and keeps the tint; a later non-null result for the same pair reopens it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | parent FR2                                                        | human decision     |
| FR7 | In cell mode, the card MUST be placed against the hovered cell's paint box, not the plot top. Horizontally, `auto` first tries the inline-end side of the box in the chart's containing region: one card gap right of the box in left-to-right, one card gap left of it in right-to-left. That side fits when the card's far edge stays within the viewport margin (`module:ChartTooltip/groupedPlacement` gap and margin); equality fits. Otherwise `auto` takes the other side. Explicit `left` and `right` take that physical side. The chart's bands, data order and hit boxes do not mirror. Vertically, the card's top aligns with the box's top. A card that would end inside the bottom viewport margin moves up until its bottom meets that margin, and never starts above the top margin; a card taller than the viewport less both margins starts at the top margin and may extend past the bottom. With `top`, the card is centered on the column's center: its band center; on a time axis without an `interval`, its instant; with an `interval`, the midpoint of the cell's two projected boundaries, before plot clipping, as a band center is (`module:Chart/timeScale` FR12) with its bottom one card gap above the box, and moves to one card gap below the box when it would start inside the top margin. The horizontal clamp of `module:ChartTooltip/groupedPlacement` FR3 and FR4 then applies. | DEC-1; `design:bidirectionality`; `module:Chart/timeScale` DEC-11 | human decision     |
| FR8 | On a chart whose primary series include a built-in `heatmapGL` series that `module:Chart/timeScale` FR6 does not remove, but which is not in cell mode (two or more heatmaps, a heatmap beside another primary series, or one heatmap without the scales FR1 names), `ChartTooltip` MUST draw no crosshair, no hover dot and no band highlight. It shows the x-group card, whose rows follow `spec:AST-115` FR14, so a heatmap adds no row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | DEC-3                                                             | human decision     |

### Transformation and precedence order

- **ORD1 — Pick.** Check FR1's series condition → find the column step and the
  row step that hold the pointer → form the pair → read the value that FR5
  selects, or mark the pair missing → resolve a missing value to `null` before
  the value text of `spec:AST-115` applies.

### Performance and resources

- **PR1 — Bounded cell selection.** The work that cell mode adds to a pointer
  move is bounded: one step lookup per axis on cached axis steps (on a time axis, on the cached columns of `module:Chart/timeScale` FR11 and FR12) and one keyed read, with no domain copy and no pass over the data. A move within the hovered cell's steps changes no state and
  starts no React commit. The tint is one element; the WebGL cells never redraw
  for hover. Pointer handling lives in the existing pointer callbacks or a ref
  callback, never in an Effect. The chart's own per-move dispatch is outside
  this rule.

## Accessibility contract

- **AR1 — Information is in the card.** The tint only marks the hovered cell;
  the card carries the column, the row and the value as text. No information
  depends on the tint's contrast.
- **AR2 — The values are in the data table.** A heatmap within the table
  limit has its own hidden table, with every cell's value or "No data"
  (`module:Chart/heatmapCells` FR4 and FR5), so assistive technology gets the
  values the card shows to pointer users. A larger heatmap gets the chart's generated summary instead (`module:Chart/dataTable` FR2).
- AR1 gap: a keyboard cannot reach individual cells, as on every chart
  (`component:ChartTooltip` open question).

## Design relationships

| Anatomy or state | Design requirement | Representation authority | Module contract |
| ---------------- | ------------------ | ------------------------ | --------------- |
| hover tint       | none               | human-selected (DEC-2)   | FR4             |

## Parent and system relationships

- `component:ChartTooltip` owns card chrome and the x-group mode. Its FR4 and FR5
  (draft) name the cell-mode exceptions for indicators and placement.
- `module:ChartTooltip/pointMode` FR1 names cell mode (DEC-1) and the
  no-marker rule (FR8).
- `module:ChartTooltip/hoverTint` owns the tint's paint (DEC-2).
- `module:Chart/heatmapCells` paints no cell for a missing value and owns the
  heatmap's hidden table; FR5 resolves the same missing value to "No data".
- `packages/charts/src/marks/heatmapHook.ts` is the realm slot that the
  `heatmapGL()` factory fills. ChartTooltip finds a chart's built-in heatmaps,
  and runs cell mode, only through it, so a chart without a heatmap ships no
  cell-mode code.
- `packages/charts/src/cardPlacement.ts` holds the card placement that the
  x-group, point and cell cards share. Cell mode, which the `heatmapGL()`
  factory installs, places the cell card with it (FR7); the gap, margin, fit
  and clamp it applies are `module:ChartTooltip/groupedPlacement`'s.
- `spec:AST-115` FR14 excepts cell mode: the card shows the row FR5 states, and
  the heatmap table shows its values as text. DEC-7 there names these.

## Verification map

| Contract | Verification                                                                       | Representative states                                                                                                                                                                                                                                                                                                                                                                               | Mutation or failure expectation                                                                                                                                                                                                   |
| -------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `ChartTooltip` mode tests                                                          | one heatmap; two heatmaps; a heatmap beside a bar; one heatmap on a linear x scale that is not a time axis; one heatmap on a time axis, without and with an `interval`; a custom series typed `heatmapGL`; mouse, hovering pen, pen in contact, touch                                                                                                                                               | a mixed, two-heatmap, custom-series or non-time linear-x chart in cell mode, a one-heatmap time-axis chart, with or without an `interval`, outside cell mode, or a one-heatmap chart with both band scales in x-group mode, fails |
| FR2      | pick tests against the mark's band steps                                           | a filled cell; a missing cell; a pointer in a gap; a shared boundary; outside the plot; on a time axis, a pointer over an absent period and over an empty interval                                                                                                                                                                                                                                  | a skipped missing cell, a gap with no cell, a boundary on the earlier step, or a cell hovered over an absent period fails                                                                                                         |
| FR3      | render tests                                                                       | cell-mode hover                                                                                                                                                                                                                                                                                                                                                                                     | any crosshair, band or dot element fails                                                                                                                                                                                          |
| FR4      | render tests against the mark's paint boxes; real-Chromium capture, light and dark | filled and missing cells; `hoverIndicator={false}`                                                                                                                                                                                                                                                                                                                                                  | a tint under the canvas, in the step box, or with the indicator off fails                                                                                                                                                         |
| FR5      | content tests                                                                      | filled; missing (an empty cell, `module:Chart/heatmapCells` FR1); duplicate rows for one pair; custom `render`                                                                                                                                                                                                                                                                                      | a card without the row, a value for a missing cell, or the wrong duplicate fails                                                                                                                                                  |
| FR6      | interaction tests                                                                  | leave; a move within one cell; a cancelled pointer; a data change that keeps the pair; one that removes it; a custom `render` that goes present → `null` → present on one pair                                                                                                                                                                                                                      | a reopened card within one cell, a closed card on a kept pair with present content, a card shown for a `null` render, a removed tint on a `null` render, or a stale tint fails                                                    |
| FR7      | placement tests; real-Chrome check                                                 | a bottom-row cell in a tall heatmap; a cell near the viewport's bottom edge; a card taller than the viewport; room on the end side; near the end edge; a right-to-left page; a right-to-left region on a left-to-right page; `top` near the viewport top; a cell on a time axis; with an `interval`, `top` over a one-month cell, on a reversed domain, and on a cell that an explicit window clips | a card anchored to the plot top, a card that leaves the box's row on a tall chart, a mirrored side in the wrong direction, or with an `interval` a `top` card centered on the interval start fails                                |
| FR8      | render tests                                                                       | two heatmaps; a heatmap beside a bar; a heatmap beside a line; one heatmap on a linear x scale that is not a time axis; a heatmap beside a bar on a time axis (timeScale FR6 removes it, so the time-bar tint stays)                                                                                                                                                                                | a position marker on a chart with an eligible heatmap, a heatmap row outside cell mode, or a time-bar group that loses its tint because of an excluded heatmap fails                                                              |
| PR1      | commit counting test; source review of the lookup                                  | many moves within one cell; a large grid                                                                                                                                                                                                                                                                                                                                                            | a commit per move within one cell, or a domain copy or data pass per move, fails                                                                                                                                                  |

## Decision log

### DEC-1 — A one-heatmap chart describes one cell

**Reference:** `module:ChartTooltip/cellMode/DEC-1`
**Decider:** `marie-lucas`, `2026-12-21`

A heatmap encodes values by color in a grid, so the useful hover answer is one
cell: its column, its row and its value. The x-group mode marks a column with a
crosshair and puts a dot on the column's first row, which points at the wrong
cell and hides under the canvas. A missing value is part of the grid, so its
cell can be hovered and reads "No data".

Rejected: hiding the crosshair and dot alone, because the card still names only the column.

### DEC-2 — The hover tint is a translucent overlay token

**Reference:** `module:ChartTooltip/cellMode/DEC-2`
**Decider:** `marie-lucas`, `2026-12-21`

The tint is a translucent token over the cell, so the cell's data color stays
readable. It is the hover tint that `module:ChartTooltip/hoverTint` owns, shared with the bar band highlight, so a hovered cell and a hovered bar column read as the same state.

### DEC-3 — No position markers on a chart with a heatmap

**Reference:** `module:ChartTooltip/cellMode/DEC-3`
**Decider:** `marie-lucas`, `2026-12-21`

A heatmap encodes no position along the y axis, so a crosshair or a hover dot
on a chart that contains one marks a place the heatmap does not hold, and a dot
can land on the wrong cell. Such a chart shows no position markers, and a band
highlight shows only on charts without a heatmap.

Rejected: keeping the crosshair and dot on charts with two heatmaps or a heatmap beside another series, because they can point at the wrong cell.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent's
card chrome, the shared placement primitives, the hidden data table, or the
mark's cell geometry.
