---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/trendLine
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-03
owners: [marie-lucas]
review_triggers: [public-api, behavior, theming, accessibility]
verified_by:
  [
    packages/charts/src/marks/trendLine.test.tsx,
    packages/charts/src/marks/marks.test.tsx,
    apps/storybook/stories/charts/Annotations.stories.tsx,
  ]
parent_component: component:Chart
references: [spec:AST-002, spec:AST-115]
---

# Trend line module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/marks/trendLine.tsx",
    "packages/charts/src/marks/linePath.ts",
    "packages/charts/src/marks/annotationLabel.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `trendLine(dataKey, options?)` builds a series definition. `TrendLineOptions` takes `color`, `curve`, `strokeWidth`, `strokeDasharray` and `label`.                                                                                                                                                                                                                                              |
| Behavior                | The mark projects each data row as `line()` does and draws a path through the finite projected points in data order, dashed by default. Unlike `line()`, it joins across a row that gives no point. Its finite values count toward the automatic y domain. It is an annotation, not a compared series.                                                                                           |
| End-user impact         | People reading a chart see a trend, a moving average, a forecast or a target path as a dashed annotation. The tooltip, the derived legend and the hidden data table show only the compared series, and series colors do not shift.                                                                                                                                                               |
| Builder impact          | Optional. A caller computes the values and passes the key. The caller states what the trend shows in the chart's `subtitle` or in visible text beside the chart.                                                                                                                                                                                                                                 |
| Compatibility/readiness | Appearance change (DEC-3): the label draws as 12px `--color-text-secondary` text with no badge, on a backing where it would cover a mark, and a `color` the caller passes no longer colors it. A trend line without `label` draws as before. FR5 gap: the label draws 10px text at weight 500 in the line color on a translucent `--color-background-popover` badge.                             |
| Review checks           | Reject a trend line that adds a tooltip row, a row label, a hover dot, a derived legend item, a palette slot, a data-table column, a name in the default accessible name or a pointer point; a value format option; a path that breaks at a row with no value; a label with no visible stroke under it; a label on a badge or in the line color; a label that covers a mark without its backing. |
| Governing rules         | DEC-1; DEC-2; DEC-3; `module:Chart/referenceLine` FR14 and FR15 (the label's style and backing); `spec:AST-115` FR2 (utility marks take no format); `spec:AST-002`.                                                                                                                                                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

Charts often show a line that annotates the data rather than plotting values a
reader compares: a fitted trend, a moving average, a forecast or a target
path. Drawn with `line()`, such a line adds a legend item, a tooltip row and a
hover dot. It also takes a palette color unless it sets one, and it adds a
table column when no other series reads its key. It then reads as one more
data series. This module draws it as an annotation that the caller supplies
one value per x for.

This record contracts the trend line mark. Computing the values, such as a
fit, is outside it.

## Compatibility and migration

- Released default preserved: `no` for a labelled trend line: its label
  loses the badge and the line color, and draws as `module:Chart/referenceLine`
  FR14 and FR15 say (DEC-3); a caller `color` colors only the stroke. `yes`
  for a trend line without `label`, which draws as before.
- Compatibility class: an appearance change for labelled trend lines; no
  option or type changes
- Migration decision: none; a caller who draws a trend with `line()` can keep
  it

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `trendLine()` builder, its options and their defaults.
- How the mark projects rows and draws its path (FR1, FR2).
- Its exclusion from data-series surfaces (FR3) and its y-domain
  contribution (FR4).
- Its label and the label's anchor (FR5); the label's style and backing are
  `module:Chart/referenceLine` FR14 and FR15.

**Does not own / non-goals**

- Point placement on the x axis and the path builder that `line()` also uses —
  owned by `line()` and `component:Chart`; this module reuses them.
- Which surfaces skip utility marks, the automatic y domain, and the order of
  layout and paint — owned by `component:Chart`.
- Computing values, such as a fitted line, its extent or its confidence
  interval — uncontracted.
- Value text for the trend in the tooltip, the table or an accessible
  description — uncontracted; `spec:AST-115` FR2 gives utility marks no format.
- `referenceLine`, `band` and `errorBar` — uncontracted here.

## Public API and concepts

| Concept           | Closed values or states                         | Meaning                                                           | Default                       | Owner                    | Stability    |
| ----------------- | ----------------------------------------------- | ----------------------------------------------------------------- | ----------------------------- | ------------------------ | ------------ |
| `dataKey`         | a key of the chart's data rows                  | the value of the trend at each row's x                            | required                      | `module:Chart/trendLine` | experimental |
| `color`           | a CSS color                                     | the stroke; it takes no palette slot and does not color the label | `var(--color-text-secondary)` | `module:Chart/trendLine` | experimental |
| `curve`           | `'linear'`, `'monotone'`, `'natural'`, `'step'` | how points join, as on `line()`                                   | `'linear'`                    | `line()`                 | experimental |
| `strokeWidth`     | a finite number, at least 0                     | the stroke width                                                  | `1.5`                         | `module:Chart/trendLine` | experimental |
| `strokeDasharray` | an SVG dash pattern                             | the dash pattern                                                  | `'6 3'`                       | `module:Chart/trendLine` | experimental |
| `label`           | a string                                        | the text of a label at the line's last visible point              | none                          | `module:Chart/trendLine` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                     | Review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------ |
| FR1 | The mark MUST project each data row, in data order, to the row's x as `line()` places it (a band center on a categorical x, the scale position on a numeric x) and to `data[dataKey]` on the y scale. It draws a path through the finite projected points, joined by `curve` as on `line()`. A row whose projected x or y is not finite gives no point. A line with one finite point draws no visible stroke. When no row gives a point, the mark draws nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | DEC-1; DEC-2              | settled      |
| FR2 | The path MUST join the finite points in data order and skip a row that gives no point, so a missing or non-finite value never starts a gap. This differs from `line()` on purpose: on an annotation, a missing row states no value. A caller who needs a visible gap draws two marks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-2                     | settled      |
| FR3 | The mark MUST add no tooltip row, row label or hover dot, no derived legend item, no palette slot, no data-table column and no name in the chart's default accessible name. It MUST give the pointer no candidate point. An explicit `legend.items` list can still show it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | DEC-1; `spec:AST-115` FR2 | settled      |
| FR4 | The mark's finite values MUST count toward the automatic y domain the same way a series' values do: a key another series also reads counts once, and a key that a stacked series reads counts through that stack's values. Its layout adds no x inset, stack or baseline. A chart with an exact `yDomain` keeps that domain. The plot clips the mark to the plot rectangle, so whatever falls outside it, including the overshoot of a smoothed `curve`, is not drawn. The mark adds no x values: a forecast needs data rows for its x values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-2                     | settled      |
| FR5 | With `label`, the mark MUST draw at most one label, anchored to the last finite in-plot point of a line with at least two finite points, when the plot has room for the label's box and a small horizontal inset. Ideally the box's right edge sits at the anchor's x and the box sits above the point, when room permits; its x and y are clamped into the plot. It draws no label when no such point exists, when `strokeWidth` is 0, or when the plot is too narrow for the label's box and a small horizontal inset, or shorter than its line box. This anchor rule does not guarantee visible ink at the anchor or exact alignment with the stroke. The box width is estimated from the label's character count, so a long label or wide glyphs can overflow it. The label draws as `module:Chart/referenceLine` FR14 says, whatever `color` is, and on the backing of its FR15 where it would cover a mark of a series. Its own curve is not such a mark, so the curve can cross a label that has no backing, as that FR15's limit says. | DEC-1; DEC-3              | settled      |
| FR6 | The mark MUST take no value format.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `spec:AST-115` FR2        | settled      |

## Accessibility contract

- **AR1 — The meaning goes in the chart's own description.** The mark exposes
  no values to assistive technology and adds no column to the hidden data
  table when the chart renders one. Its documentation and examples state what
  the trend shows in the chart's `subtitle`, which the chart associates with
  the chart image as its description in the DOM, or in visible text beside the
  chart. A label drawn inside
  the chart image is not that description. Exact values that a reader needs,
  such as forecast values, belong in a form outside the mark, such as a table
  that the product renders.

## Design relationships

| Anatomy or state | Design requirement                                                                                                                  | Representation authority | Module contract |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | --------------- |
| trend stroke     | an annotation reads as distinct from data without relying on color; the dashed default is intent for Design to decide, not approved | unsettled                | FR1             |
| stroke color     | the stroke meets non-text contrast against the plot and the marks                                                                   | unsettled                | FR1             |
| label            | label text meets text contrast in light and dark                                                                                    | DEC-3                    | FR5             |

## Parent and system relationships

- `component:Chart` owns layout, the automatic y domain, palette assignment,
  the surfaces that skip utility marks, and the render pass.
- `line()` owns point placement and joining; this module reuses them.

## Verification map

| Contract | Verification                               | Representative states                                                                                                                                                                                                                                                                                                                                                         | Mutation or failure expectation                                                                                                                                                                                                                                                                                           |
| -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `trendLine.test.tsx`                       | numeric x with an exact y domain; categorical x; a monotone curve; no finite value                                                                                                                                                                                                                                                                                            | points placed off the band centers or the scale positions, or an empty path element, fail                                                                                                                                                                                                                                 |
| FR2      | `trendLine.test.tsx`                       | a missing middle value; a label on a line that joins across a missing value                                                                                                                                                                                                                                                                                                   | a path that starts a gap at a row with no value fails                                                                                                                                                                                                                                                                     |
| FR3      | `trendLine.test.tsx`                       | derived legend, palette order, table columns, accessible name, tooltip card, hover dots, pointer points                                                                                                                                                                                                                                                                       | removing the mark from the utility marks, a hover dot on the trend, or resolving points, fails                                                                                                                                                                                                                            |
| FR4      | `trendLine.test.tsx`                       | trend values above the data                                                                                                                                                                                                                                                                                                                                                   | a mark that reads no data key fails                                                                                                                                                                                                                                                                                       |
| FR5      | `trendLine.test.tsx`; real-browser capture | a label at the line end; the last point outside the plot; a line with one finite point; a line that joins across a missing value; every point outside the plot; stroke width 0; a narrow plot; no label; the width bound with a 2px inset on each side; the height bound with no vertical inset, at the label's line box; a caller `color`; a label over another series' line | a label at the first point, on a point outside the plot, on a line with one finite point, on a zero-width stroke, or in a plot too small for it, fails; dropping the inset, or a strict width or height bound, fails a fit-bound test; a badge, the line color on the text, or a covering label without its backing fails |
| FR6      | `trendLine.test.tsx` type assertion        | `TrendLineOptions`                                                                                                                                                                                                                                                                                                                                                            | adding `formatValue` fails the type check                                                                                                                                                                                                                                                                                 |
| AR1      | `trendLine.test.tsx`; story documentation  | a chart with a subtitle and a labelled trend line                                                                                                                                                                                                                                                                                                                             | an image description that is not the subtitle fails                                                                                                                                                                                                                                                                       |

## Decision log

### DEC-1 — A trend line is a utility mark that reads one value per x

**Reference:** `module:Chart/trendLine/DEC-1`
**Decider:** `marie-lucas`, `2026-12-01`

A trend line takes a data key and draws its value at every x, as `line()`
does. What makes it a trend line is its dashed styling, its label and that the
chart treats it as an annotation rather than a compared series. One value per
x covers fitted trends, moving averages, forecasts and target paths, and a
caller computes the values in whatever way fits the product.

Rejected: `line()` with an annotation option, because one input would then switch the legend, the tooltip, the palette and the table together.

### DEC-2 — A trend line joins across missing values, keeps curves and counts toward the y domain

**Reference:** `module:Chart/trendLine/DEC-2`
**Decider:** `marie-lucas`, `2026-12-02`

On an annotation, a missing row states no value rather than a missing
observation. So the line joins its finite points across such a row, and a
target path or forecast with values on a few rows draws as one line. A caller
who needs a visible gap draws two marks. The line keeps `line()`'s curves, so
a smoothed moving average or forecast draws as one. On a page that draws no
other line, the curve code the mark loads, the same code that `line()` uses,
is an accepted cost. The line's finite values count toward the automatic y
domain like a series' values; an exact `yDomain` overrides them.

Rejected: a gap at each missing row, as on `line()`, because values on two distant rows would then draw nothing between them.

### DEC-3 — A trend line's label matches the reference line's label

**Reference:** `module:Chart/trendLine/DEC-3`
**Decider:** `marie-lucas`, `2026-12-23`

A trend line labels its line the way a reference line does: 12px secondary
text with no badge, on a backing where it would cover a mark. The two
annotation marks then label their lines alike, and the label meets text
contrast whatever the line's color.

Rejected: a badge in the line color for trend lines only, because two annotation labels then look different for the same role.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, layout, the
render pass, current audit results or implementation steps. It links to their
canonical owners.
