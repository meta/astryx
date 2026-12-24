---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/seriesHighlight
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-23
owners: [marie-lucas, cixzhang]
review_triggers: [public-api, behavior, theming, accessibility]
verified_by:
  [packages/charts/src/Chart.test.tsx, packages/charts/src/ChartLegend.test.tsx]
parent_component: component:Chart
references:
  [
    module:ChartLegend/highlightInput,
    module:ChartTooltip/pointMode,
    module:Chart/utilityMarks,
    module:Chart/webglSeriesColor,
    architecture:react-component-runtime,
    architecture:public-component-api,
    design:reduced-motion,
    spec:AST-108,
    spec:AST-066,
  ]
---

# Series highlight module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress.

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/charts/src/Chart.tsx", "packages/charts/src/legend.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | The legend config takes `highlightBehavior: 'series' \| 'none'` (`module:ChartLegend/highlightInput`); its default is `'series'` (DEC-5). No other prop, field or export. The dimmed emphasis is the Core data token `--opacity-data-dimmed` (DEC-4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Behavior                | Chart holds one series highlight: a set of primary series, or none. Its built-in legend sets it from hover and keyboard focus. While it is set, every other primary series, and any band or error bar that follows one, paints at the dimmed emphasis (0.4, DEC-4); the highlighted series paint unchanged and above the other primary series on their paint surface, below any annotation that painted above them. Axes, grid, unlinked utility marks, the legend and the tooltip keep their emphasis. No layout moves, the tooltip picks the same point, and clearing restores each surface's base stacking (FR5). Series that share a label, a representative color and a swatch shape derive one legend item (FR10).                                                                                |
| End-user impact         | People comparing series in a multi-series chart point at or tab to a legend item and see that series stand out while the others recede, so they can follow one line or one set of bars through a crowded plot. No highlight applies to a chart with one series, a heatmap, or a legend whose items name no series; there, merged derived items (FR10) are the only change.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Builder impact          | Every Chart whose built-in legend has two or more derived items, and no heatmap, gains the highlight; a caller turns it off with `highlightBehavior: 'none'` (DEC-5). A derived legend that repeated a label, color and swatch shape shows it once (FR10). Caller-supplied legend items take no part (DEC-6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Compatibility/readiness | A changed default on the canary charts package (DEC-5, pending the INV3 owner's ruling; FR10). OQ4 (text a series draws) is open. DEC-4 gap: Core's data token layer has no `--opacity-data-dimmed`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Review checks           | Reject a highlight change that re-runs layout, palette assignment or any series' `resolve` or `render`; a dim that changes color, stroke width, size, geometry or layout; a dimmed axis, grid line, unlinked utility mark, legend item or tooltip indicator; a paint order after clearing other than each surface's base stacking, after any sequence of targets; a tooltip pick that follows the highlight's paint order; a WebGL buffer, program or context rebuilt for a highlight change; a fade other than FR6 specifies, or any fade under reduced motion; an Effect that sets the highlight; a highlight on a chart with a `heatmapGL` series; a repeated derived item for series that share a label, a representative color and a swatch shape, or a merged item for series that differ in one. |
| Governing rules         | `component:Chart` FR3 (paint order) and FR4 (primary and utility series); `module:ChartLegend/highlightInput` FR1–FR5 (the legend source); `design:reduced-motion` DR2; `spec:AST-108` FR2 (duration and easing tokens); `architecture:react-component-runtime` INV2, INV3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

This table is a review projection; the body below is authoritative.

## Intent

A reader of a multi-series chart often wants to follow one series through the
plot: one line among six, or one segment colour across grouped bars. The
legend already names each series. This module lets the legend point at a
series: Chart emphasizes the series a legend item stands for and recedes the
others, for as long as the reader points at or focuses that item. The
emphasis changes only opacity and paint order. It changes no data, scale,
layout or text.

Chart owns the highlight state and how the plot paints it.
`module:ChartLegend/highlightInput` owns the input on legend items that sets
the state (its FR1–FR5). The legend is
the only source of the highlight. Another source, such as keyboard navigation
inside the plot or a highlight from a hovered bar, joins through an amendment
of this record and takes its place in ORD1.

## Compatibility and migration

- Released default preserved: no, by DEC-5 and DEC-8. A Chart whose built-in
  legend has two or more derived items, and no heatmap, gains a tab stop and a
  hover response; a derived legend that repeated a label, a representative
  color and a swatch shape shows that item once.
- Compatibility class: a changed default on the canary charts package, plus
  one optional legend config field.
- Migration decision: DEC-5. A caller who wants the shipped interaction, with
  no hover response and no tab stop, sets `highlightBehavior: 'none'`; merged
  derived items (FR10) still apply, and a caller who wants one row per series
  supplies `items`.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The series highlight state: its target, when it applies, and how sources
  combine (FR1–FR3, FR7, FR9, ORD1).
- How the plot paints a highlight: which output dims, by how much, paint
  order and motion (FR4–FR6).
- One derived legend item for primary series that share a label, a
  representative color and a swatch shape (FR10).
- The highlight's cost bounds (PR1, PR2).

**Does not own / non-goals**

- Aggregate module protocol, paint layers and ordering — owned by
  `component:Chart`.
- The legend's pointer, focus and keyboard input, its roving focus and its
  item semantics — owned by `module:ChartLegend/highlightInput` FR1–FR5 and AR1–AR4.
- Tooltip content, modes and indicators — owned by `component:ChartTooltip`
  and `module:ChartTooltip/pointMode`; FR8 states only that the highlight
  leaves them unchanged.
- Hiding, isolating or filtering a series, such as a legend click that toggles visibility.
- A highlight driven from the plot (hovering a line, a bar or a point).

## Public API and concepts

| Concept            | Closed values or states                    | Meaning                                                                                                       | Default            | Owner                               | Stability    |
| ------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------------------------- | ------------ |
| highlight target   | a non-empty set of primary series, or none | the series a highlight emphasizes                                                                             | none               | `module:Chart/seriesHighlight`      | internal     |
| highlight source   | legend hover, legend focus                 | an input that sets the target while it is active (ORD1)                                                       | none               | `module:Chart/seriesHighlight`      | internal     |
| highlight behavior | `'series'`, `'none'`                       | on the legend config: `'series'` lets the legend set the highlight where FR3 allows it; `'none'` turns it off | `'series'` (DEC-5) | `module:ChartLegend/highlightInput` | experimental |
| dimmed emphasis    | an opacity from 0 to 1                     | the opacity at which a series outside the target paints: the Core data token `--opacity-data-dimmed`          | 0.4 (DEC-4)        | `module:Chart/seriesHighlight`      | experimental |

## Behavioral contract

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Basis                                     | Draft review state                         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------ |
| FR1  | Chart MUST hold at most one highlight target at a time: a non-empty set of primary series, or none. It starts as none. The target names series by their identity in Chart, not by key or label, so two series that share a key or a label are separate. Only the built-in legend that Chart renders from its `legend` prop sets it (ORD1). A `ChartLegend` rendered outside Chart sets nothing and behaves as a plain list.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-1, DEC-2                              | verify                                     |
| FR2  | A legend item MUST target the series it stands for. A derived item (from `legend` set to `true`, or a config without `items`) targets the primary series Chart derived it from: the one series, or every series FR10 merges into it. A caller-supplied item in `items` targets nothing and takes no part in the highlight (DEC-6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-2; DEC-6; DEC-8                       | verify                                     |
| FR3  | The highlight MUST apply only when all of these hold: the legend's highlight behavior is `'series'` (default `'series'`, DEC-5); the built-in legend shows at least two items that target a series; and no primary series is a `heatmapGL`. Otherwise no target is set, no series dims, and the legend renders and behaves as it does without the highlight. When a render ends these conditions while a target is set, the target clears.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-1; DEC-3; DEC-5                       | human decision (DEC-5 pending INV3 ruling) |
| FR4  | While a target is set, every primary series outside it MUST paint at the dimmed emphasis (`--opacity-data-dimmed`, DEC-4): its whole output (lines, points, areas, bars, candlesticks, WebGL points and streams) is composited as one layer per series at that opacity, so overlapping parts of one series do not darken each other. The dim multiplies the series' own opacity: an area at 0.3 paints at 0.12 when the dimmed emphasis is 0.4. A `band` or `errorBar` that follows a series through `follow()` (`module:Chart/utilityMarks`) takes that series' emphasis. Series in the target paint unchanged. The grid, axes, axis titles, the chart heading, utility marks that follow no series (`referenceLine`, `trendLine`, and an unlinked `band` or `errorBar`), the legend and the tooltip keep their emphasis. The dim changes opacity only: no color, stroke width, point size, geometry, scale or layout changes. Built-in primary marks, and a linked band or error bar, draw no text of their own; text that a series draws in its output follows OQ4.                                                                                      | DEC-1; DEC-4; OQ4                         | human decision (OQ4)                       |
| FR5  | While a target is set, its series MUST paint above every other primary series on the same paint surface, in their base stacking among themselves; a linked `band` or `errorBar` keeps its place. A utility mark that follows no series (`referenceLine`, `trendLine`, and an unlinked `band` or `errorBar`) and paints above any target series in the base stacking paints above the target series while the target is set, so a raised series never covers an annotation label (`module:Chart/referenceLine` FR15) that painted above it. On the SVG surface the series stay inside Chart's series layer (`component:Chart` FR3), below the SVG axes, pointer layer, interactions, tooltip indicators and children. The base stacking is a surface's stacking with no highlight: `series` order on the SVG surface, `dotGLInteractive` included, and the order the canvases mounted among overlay canvases. Each target change leaves the order ORD2 gives for the new target, and clearing the target leaves every surface in its base stacking, after any sequence of target changes, including hand-offs between targets and targets of several series. | DEC-1                                     | verify                                     |
| FR6  | A change of emphasis MUST fade over the theme's `--duration-fast-min` with `--ease-standard` (`spec:AST-108` FR2). The duration follows the theme's motion tempo and any override of the token: 130 ms at the default tempo, 195 ms at tempo 1.5. No fixed cap applies. A change from one target to another fades each series directly to its new emphasis, with no frame where every series is at full emphasis between them. A change of paint order (FR5) applies at once. Under reduced motion, every emphasis change applies at once (`design:reduced-motion` DR2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | DEC-1; DEC-7; `design:reduced-motion` DR2 | settled                                    |
| FR7  | Sources MUST combine by ORD1: the target is that of the most recently started source that is still active. When a source ends, the target of the next most recent active source applies; with no active source, the target clears. Escape on the legend ends every legend source of that chart.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-2                                     | verify                                     |
| FR8  | The highlight MUST NOT change tooltip content, row order or the tooltip mode, and MUST NOT change which point the tooltip picks: the pick reads the chart's base paint order, the paint order with no highlight. Where two dots tie for the pick, the tie follows the base order (`module:ChartTooltip/pointMode` FR2), and the card can describe a dot that FR5 paints beneath a target's dot. The tooltip's crosshair, band highlight, hover dots and point highlight keep full emphasis in their own layer (`component:Chart` FR3). A tooltip and a highlight show together where the inputs allow it, such as a keyboard highlight while a mouse hovers the plot. The chart's accessible name, description and hidden data table do not change.                                                                                                                                                                                                                                                                                                                                                                                                         | DEC-2                                     | verify                                     |
| FR9  | When a render no longer shows the legend item whose source set the target, that source ends (FR7). A data change that keeps the item keeps the target.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | DEC-2                                     | verify                                     |
| FR10 | Chart's derived legend MUST give one item to primary series that share a label, a representative color (`series.color`, or the palette color Chart assigns) and a swatch shape. The item takes the position of the first of them and that shared label, color and shape; it targets all of them (FR2), so hovering or focusing it raises them together, in their base stacking (FR5). Series that differ in any of the three keep their own items. The merge applies whether or not the highlight applies, and caller-supplied `items` are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | DEC-8                                     | settled                                    |

FR10 limit: the chart's generated accessible name (`component:Chart` ORD3) still lists each primary series' label, so merged series repeat there.

FR5 limit: a `dotGL` or `streamGL` series draws on its own overlay canvas laid
over the chart's whole SVG, as it does without a highlight: over every SVG
series and over the SVG axes, interactions, SVG tooltip indicators and
children. The highlight changes neither surface. An SVG series in the target
still paints below every overlay canvas, and a dimmed overlay canvas still
paints over the axes and the SVG tooltip indicators. Among overlay canvases,
the target's paints above the others. A `dotGLInteractive` series draws its
canvas inside its own SVG series group, so it is an SVG series here and rises
inside the SVG series layer. The point-mode highlight
(`module:ChartTooltip/pointMode` FR6) paints above the overlay canvases, and
the tooltip card is a Layer in the top layer and paints above both surfaces.

### Transformation and precedence order

- **ORD1 — Sources.** Legend hover and legend focus are the sources. Each is
  active from the input that starts it until the input that ends it
  (`module:ChartLegend/highlightInput` FR1, FR2). A tap is not a source
  (`module:ChartLegend/highlightInput` FR3). The most recently started active
  source decides the target (`architecture:interaction-modality` INV8). When it
  ends, the next most recent active source decides; with none, no target is
  set. A source that the target's item
  leaving the legend ends (FR9) ends the same way.
- **ORD2 — Paint.** Resolve FR3 → resolve the target from ORD1 → assign each
  primary series and each linked utility mark full or dimmed emphasis (FR4) →
  order each paint surface's series with the target last and the rest in their
  base stacking, except that a utility mark that follows no series and painted
  above a target series stays above it, or every series in its base stacking
  with no target (FR5) →
  fade or apply at once (FR6). The tooltip pick reads the base stacking (FR8).

### Performance and resources

- **PR1 — Paint-only update.** A target change MUST NOT re-run layout, scale
  derivation, palette assignment, link resolution, or any series' `resolve` or
  `render`, and MUST NOT re-render a mark's React subtree. Its own work grows
  with the number of series, not with the number of data points: one emphasis
  value per series and linked utility mark, plus the paint order FR5 requires.
  For a WebGL series it creates no context, program or buffer and uploads no
  geometry; at most it changes the canvas's compositing opacity or redraws once
  with no new geometry. A pointer move within the same legend item, or
  a repeated focus on the focused item, changes no state.
- PR1 limit: a target change repaints the SVG series layer, so its paint cost
  grows with the number of elements the series draw.
- **PR2 — Input in callbacks.** The legend sources run in the items' pointer,
  focus and key callbacks (`architecture:react-component-runtime` INV2, INV3);
  no Effect sets or clears the target.

## Accessibility contract

- **AR1 — Emphasis only.** The highlight adds no information: every series
  stays drawn, the data table and the accessible name do not change, and
  assistive technology receives no announcement for it.
- **AR2 — Keyboard parity.** Every target a pointer can set from the legend,
  the keyboard can set too (`module:ChartLegend/highlightInput` FR2, AR1).
- **AR3 — Motion.** FR6 applies `design:reduced-motion` DR2: under reduced
  motion the emphasis changes at once.
- **AR4 — Target contrast.** Series in the target keep their colors, opacity
  and contrast. Dimmed series are a temporary state the reader asks for; their
  contrast at the dimmed emphasis is lower by design and is not a substitute
  for the series' own contrast when no target is set.

## Design relationships

| Anatomy or state | Design requirement                                              | Representation authority | Module contract |
| ---------------- | --------------------------------------------------------------- | ------------------------ | --------------- |
| target series    | stands out by contrast with the others, not by a heavier stroke | DEC-1 (proposal)         | FR4, FR5        |
| other series     | recede but stay visible, so the reader keeps their context      | DEC-1; DEC-4             | FR4             |
| emphasis change  | a short fade, or none under reduced motion                      | `design:reduced-motion`  | FR6             |

### Design decisions

<!-- design-decisions:v1 -->

| ID  | Decision                                                                                      | Intent or reason                                                                                             | Applies to | Allowed variation                                                    |
| --- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------- |
| DD1 | Other series dim; none is hidden.                                                             | The reader keeps the other series as context while following one.                                            | FR4        | The value of `--opacity-data-dimmed` (DEC-4).                        |
| DD2 | No stroke width, point size or label weight changes.                                          | A heavier stroke would change the line's weight and could overlap neighbours; opacity alone moves no pixels. | FR4        | None.                                                                |
| DD3 | The target rises above the other primary series, below the annotations that painted above it. | Where lines cross, the followed line stays on top.                                                           | FR5        | Order among several target series follows their base stacking (FR5). |

## Parent and system relationships

- `component:Chart` owns the paint layers (FR3) and which series are primary
  or utility (FR4); this record dims and orders series on their own paint surface (the SVG series
  layer, or among overlay canvases) and moves neither surface.
- `module:ChartLegend/highlightInput` FR1–FR5 owns the input that starts and ends each
  legend source, the roving focus, and the item semantics.
- `component:ChartTooltip` and `module:ChartTooltip/pointMode` own the tooltip
  and its indicators; FR8 keeps them unchanged.
- `module:Chart/utilityMarks` owns `follow()`; FR4 gives a following band or
  error bar its owner's emphasis.
- `module:Chart/referenceLine` FR15 and `module:Chart/trendLine` FR5 own the
  annotation labels and their backing; FR5 keeps an annotation above a raised
  series it painted above.
- `module:Chart/webglSeriesColor` owns the WebGL series color; the highlight
  changes only the canvas's opacity (PR1).

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                                                        | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR3  | `Chart.test.tsx` highlight suite                                                                                                                                                                                                                                                                                                                                                                    | derived legend with 1, 2 and 6 items; two series with one label, one color and one swatch shape (one merged item targeting both), and pairs that differ only in color or only in swatch shape (two items); two series with one key; caller-supplied `items`; standalone `ChartLegend`; `highlightBehavior` `'series'` and `'none'`; a chart with a `heatmapGL`; a render that drops to one item while highlighted                                                                                                                                                                                | a target from a standalone or caller-supplied legend, a target by key, a highlight on a heatmap chart or with one item, or a stale target after FR3 ends, fails                                                                                                           |
| FR4      | `Chart.test.tsx` emphasis assertions; real-Chromium pixels, light and dark; a theme that sets `--opacity-data-dimmed`                                                                                                                                                                                                                                                                               | line, area (own opacity 0.3), grouped and stacked bars, dot, candlestick, `dotGL`, `streamGL`; a followed band and error bar; an unlinked band; reference and trend lines; grid and axes                                                                                                                                                                                                                                                                                                                                                                                                         | a dimmed axis, grid line, unlinked utility mark or target series, an undimmed other series or followed band, or a changed color, stroke width or size, fails                                                                                                              |
| FR5      | DOM and paint order assertions; a seeded generated check that draws series lists mixing SVG primary series, `dotGLInteractive`, overlay WebGL series and utility marks that follow no series, applies random sequences of single- and multi-series targets and clears, and compares every surface's order after each step with an independent model of FR5; real-Chromium pixels at a line crossing | target first, middle and last in `series`; two target series; hand-offs A→B→C→none and A→B→A→none; a two-series target, then a one-series target, then none; a WebGL and an SVG series in one chart; two `dotGL` series after the caller reorders them, set and cleared; a `line` and a `dotGLInteractive` series, each highlighted in turn; two `bar` series and a labelled `referenceLine` listed after them whose label covers a bar of the highlighted series; a `referenceLine` listed between two `bar` series, with the first highlighted; a labelled `trendLine` listed after the series | a target below another series on its surface where they cross, a target series painted over an annotation that painted above it with no highlight, an order after a hand-off other than ORD2's, or an order after clearing other than each surface's base stacking, fails |
| FR6      | computed transition assertions; real-Chromium timing                                                                                                                                                                                                                                                                                                                                                | set, move, clear; default tempo; tempo 1.5; an overridden `--duration-fast-min`; reduced motion on; theme `reducedMotion: 'always'`                                                                                                                                                                                                                                                                                                                                                                                                                                                              | a fade that does not follow the token, a frame with every series at full emphasis between two targets, or any fade under reduced motion, fails                                                                                                                            |
| FR7, FR9 | source-order tests; a seeded generated check of random hover, focus, blur, Escape and leave sequences against an independent model of ORD1                                                                                                                                                                                                                                                          | focus then hover then leave; hover then focus then leave; Escape with both active; the focused item removed by a data change                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | a target from an ended source, or an older source winning over a newer one, fails                                                                                                                                                                                         |
| FR8      | `ChartTooltip.test.tsx` and `ChartTooltip.pointMode.test.tsx` with a target set                                                                                                                                                                                                                                                                                                                     | x-group mode, point mode; keyboard highlight plus mouse hover on the plot; two coincident dots of two series on one surface, the lower series' legend item keyboard-focused, and the pointer at equal distance                                                                                                                                                                                                                                                                                                                                                                                   | a changed row, mode or indicator, an indicator at the dimmed emphasis, or a pick that changes when the target changes, fails                                                                                                                                              |
| FR10     | `Chart.test.tsx` derived-legend suite                                                                                                                                                                                                                                                                                                                                                               | two `bar` series in two stacks with one label and one static color; one label with palette colors that wrap to the same color; same label and color with a `bar` and a `line`; a merged target of two `dotGL` series whose canvases mounted in an order other than `series` (canvases [B, A, C], series [A, B, C], merged {A, B} paint B then A on top of C); `highlightBehavior: 'none'`; caller-supplied `items`                                                                                                                                                                               | a repeated item for series that share all three, a merged item for series that differ in one, a merged item that targets only one series, a merged target raised in `series` order instead of its base stacking, or a change to caller-supplied items, fails              |
| PR1      | render-count instrumentation; WebGL call spy; real-Chromium performance trace                                                                                                                                                                                                                                                                                                                       | 10 series of 1,000 points with a dot per point; `dotGL` with 100,000 points; hover across every item; hand-offs between targets                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | a `resolve`, `render` or mark re-render, layout work, or a WebGL buffer upload or context creation on a target change, fails; no frame-time budget is set                                                                                                                 |
| PR2, AR1 | source review for Effects; accessibility tree before and after a target change                                                                                                                                                                                                                                                                                                                      | hover, focus                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | an Effect that sets the target, or a changed name, description, table or live region, fails                                                                                                                                                                               |

## Decision log

### DEC-1 — The legend highlights a series

**Reference:** `module:Chart/seriesHighlight/DEC-1`
**Decider:** `marie-lucas`, `2026-12-23`

Charts let a reader highlight a series from its legend item. The styling
starts from a best guess that the design owner tunes: the other series dim to
the dimmed emphasis, the highlighted series rises above them, and nothing
moves.

The Decider's words: "Legend hover highlight is the direction we should go…
add this feature to the charts… For the styling, let's look at what other
libraries do. We'll start with our best guess and [the design owner] can update it later."

### DEC-2 — Chart owns one highlight; the legend is a source

**Reference:** `module:Chart/seriesHighlight/DEC-2`
**Decider:** pending

One state in Chart, a set of series, holds the highlight, and each input that
can set it is a source in ORD1. The legend stays a renderer of items that
reports input; it holds no highlight of its own. A later source, such as
keyboard navigation in the plot, adds to ORD1 instead of adding a second
highlight. A target is a set, so one legend item can stand for several series.

Rejected: a highlight state inside the legend, because a second source would then need a second state that could disagree with it.

### DEC-3 — A chart with a heatmap has no series highlight

**Reference:** `module:Chart/seriesHighlight/DEC-3`
**Decider:** `marie-lucas`, `2026-12-23`

A `heatmapGL` encodes its values in the color of each cell, not in a series
color the legend names. Dimming the heatmap would hide the values it shows,
and its legend item does not name its color range. FR3 therefore turns the
highlight off on a chart with a `heatmapGL` series, so its legend keeps no
tab stop and no hover response.

### DEC-4 — The dimmed emphasis is 0.4

**Reference:** `module:Chart/seriesHighlight/DEC-4`
**Decider:** `marie-lucas`, `2026-12-23`

Series outside the target paint at the opacity of the Core data token
`--opacity-data-dimmed`, which is 0.4 in Core's data defaults and which a
theme sets through `tokens`. One value applies to every mark. The Decider
chose 0.4 "for now": it is the starting value, and design tunes it through the
token. At 0.4 the other series stay readable as context; text that dims with
a series falls below text contrast (OQ4).

DEC-4 gap: Core's data token layer (`spec:AST-066`) has no
`--opacity-data-dimmed`; the charts package has no themeable dimmed emphasis.

Rejected: a value private to the charts package, because a theme could not tune it.

### DEC-5 — The highlight is on by default

**Reference:** `module:Chart/seriesHighlight/DEC-5`
**Decider:** `marie-lucas`, `2026-12-23`

`highlightBehavior` defaults to `'series'`, so every Chart whose built-in
legend has two or more derived items, and no heatmap, gains the highlight
without a code change; `'none'` turns it off. This default departs from
`architecture:public-component-api` INV3, under which a new behavior prop
defaults to the shipped behavior, and holds only with that record owner's
ruling. Without it, `highlightBehavior` defaults to `'none'` and the docs set
`'series'` in their examples.

### DEC-6 — Caller-supplied legend items name no series

**Reference:** `module:Chart/seriesHighlight/DEC-6`
**Decider:** `marie-lucas`, `2026-12-23`

A caller-supplied legend item has no field that names series, so it takes no
part in the highlight. The Decider's answer: "not now". Merged derived items
(DEC-8) cover series that share a label, color and swatch shape.

Rejected: an optional series-key list on legend items, because it adds a public field no current case needs.

### DEC-7 — The fade follows the motion token

**Reference:** `module:Chart/seriesHighlight/DEC-7`
**Decider:** `marie-lucas`, `2026-12-23`

The emphasis fade takes `--duration-fast-min` and `--ease-standard` with no
cap (FR6), so it follows the theme's motion tempo and any override of the
token, like the theme's other short motion.

Rejected: a 150 ms cap, because a slow theme would fade this highlight faster than its other short motion.

### DEC-8 — Series that look alike share one legend item

**Reference:** `module:Chart/seriesHighlight/DEC-8`
**Decider:** `marie-lucas`, `2026-12-23`

Series that share a label, a representative color and a swatch shape read as
one key, so the derived legend shows them once and that item highlights all of
them (FR10), such as an "Online" series in each of two stacks. All three must
match, so a bar and a line with one label and color keep their own items.

Rejected: one item per series, because the legend then repeats identical rows.

## Open questions

- **OQ4 — Text a series draws.** (`human-design`; deferred by the owner, marie-lucas, 2026-12-23) Does text that a series
  draws in its own output, such as a value label in a custom series, dim with
  it?
  - It dims with the series. At 0.4, black text on white falls to about 2.9:1,
    below the 4.5:1 text minimum.
  - It keeps full opacity. Chart then needs the series to mark its text, so
    the text stays outside the series' dimmed layer.

## Content boundary

This record does not duplicate consumer signatures or examples, the legend's
input model, tooltip rules, paint layers outside the series layer, current
audit results or implementation steps. It links to their canonical owners.
