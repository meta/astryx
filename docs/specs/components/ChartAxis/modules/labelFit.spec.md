---
schema_version: 3
template_version: 4
kind: module
id: module:ChartAxis/labelFit
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas]
review_triggers:
  [public-api, behavior, layout, accessibility, interaction, responsive]
verified_by:
  [
    packages/charts/src/ChartAxis.test.tsx,
    packages/charts/src/categoryLabelFit.test.ts,
    packages/charts/src/labelRoom.test.ts,
    packages/charts/src/internal/wordSegments.test.ts,
    packages/charts/src/internal/TruncationTarget.test.tsx,
  ]
parent_component: component:ChartAxis
references:
  [
    spec:AST-002,
    spec:AST-017,
    spec:AST-115,
    module:Chart/axisTitle,
    component:Text,
    component:Tooltip,
    architecture:internationalization,
    architecture:public-component-api,
    design:bidirectionality,
  ]
---

# Category label fit module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/ChartAxis.tsx",
    "packages/charts/src/Chart.tsx",
    "packages/charts/src/categoryLabelFit.ts",
    "packages/charts/src/labelRoom.ts",
    "packages/charts/src/categoryLabelTargets.tsx",
    "packages/charts/src/internal/wordSegments.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `ChartAxisProps` gains `maxLabelLines?: number`. No prop turns rotation or shortening on or off. `truncate` and `maxTicks` keep their meaning.                                                                                                                                                                                                                                                                                                                                                                       |
| Behavior                | On a category axis, each label draws on one line, then wraps at word boundaries up to the line limit, then ends in an ellipsis. When a shortened label would keep too few characters, the labels on a top or bottom axis turn 45° away from the plot, steepen toward vertical as needed, and shorten to fit. Labels thin out only when even vertical labels have no room. The edge's inset grows to fit the labels, up to a cap. A shortened label shows its full text in Core's truncation tooltip on hover or tap. |
| End-user impact         | People reading a category chart on a narrow screen see a label for far more categories, instead of a few labels with gaps between them. A long name wraps or ends in an ellipsis instead of overlapping its neighbour or running past the chart, and hovering or tapping it shows the whole name. These outcomes hold within the width estimate's limit (FR3); a very small plot can leave a label with no glyph.                                                                                                    |
| Builder impact          | No change needed. A caller can set `maxLabelLines`. The plot of a category chart can get smaller on a category axis's edge, because the inset grows to fit the labels.                                                                                                                                                                                                                                                                                                                                               |
| Compatibility/readiness | Default change on every category axis; ordinary continuous axes keep their labels and inset. The charts package is private (`spec:AST-017` FR2). FR3 names a limit. FR11 gaps: a keyboard user cannot open the tooltip, and dense labels can have small or overlapping targets. AR2 gap: some labels' full text reaches assistive technology through no other text. AR4 gap: exposed drawn text reads shortened.                                                                                                     |
| Review checks           | Reject, without an explicit `maxTicks`, a label that overlaps its neighbour; under any `maxTicks`, a label past the svg or its label room; a split character or a word broken inside a spaced script; a clipped glyph; a runtime text measurement; a category label thinned while vertical labels fit; a lost last label; a rotation or shortening switch; a changed non-time continuous axis; a tooltip on a label drawn in full; a second ellipsis after `truncate`.                                               |
| Governing rules         | DEC-1 to DEC-9; `spec:AST-115` FR10, FR15; `module:Chart/axisTitle` FR2, FR5, FR7; `component:Tooltip`; `architecture:internationalization` INV8, INV11; `design:bidirectionality` DR5, DR9; WCAG 1.4.13; WCAG 2.5.8 and 2.1.1 with FR11's gaps.                                                                                                                                                                                                                                                                     |

This table is a review projection; the body below is authoritative.

## Intent

A category axis names each category under or beside its band, such as a
product, a country or a month. When the names are long or the chart is narrow,
the names must stay readable and must not overlap. This module contracts how a
`ChartAxis` on a band scale fits its labels: the line limit, wrapping,
shortening, rotation, thinning, the room the labels take, and how a reader gets
a shortened label's full text.

## Compatibility and migration

- Released default preserved: `no`; every category axis changes how it fits its labels and how much room they take
- Compatibility class: default change inside a private package (`spec:AST-017` FR2); `maxLabelLines` is additive; `truncate` and `maxTicks` keep their meaning and their handling of every value
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Which labels a category axis draws and how each one fits: one line, wrapped, shortened or rotated (FR4, FR5, FR10).
- The word breaks of a wrapped label (FR6) and the line limit, `maxLabelLines` (FR7).
- The label room of a category axis's edge (FR9).
- The full-text tooltip of a shortened label and its target (FR11, AR3).

**Does not own / non-goals**

- Tick values, density and labels of a continuous axis — owned by `component:ChartAxis` (draft context, FR6 there). An ordinary continuous axis keeps them (FR1). `module:Chart/timeScale` FR4 and FR9 own calendar ticks and their fit on explicitly selected time axes.
- Tick text and the `formatTick` call — owned by `spec:AST-115` (FR13, FR15).
- `truncate`'s character count and `maxTicks`'s label cap — owned by `component:ChartAxis` (draft context, FR5 and FR4 there). FR2 and FR10 keep them.
- The base inset and the plot geometry — owned by `component:Chart` (draft context; no current record decides them).
- The title allowance — owned by `module:Chart/axisTitle` (FR2).
- The tooltip's surface, timing, placement and dismissal — owned by `component:Tooltip`, as the truncation tooltip of `component:Text` FR4 uses them.
- The hidden data table, its row headers and cells — owned by `component:Chart`; their text follows `spec:AST-115`.
- A rotation switch, a shortening switch, a label style option and a hidden category list for charts without a data table — not offered.

## Public API and concepts

| Concept         | Closed values or states                               | Meaning                                                                                                                                                                           | Default        | Owner                       | Stability    |
| --------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------- | ------------ |
| category axis   | a `ChartAxis` whose edge reads a band scale           | an axis whose ticks are categories; this module applies to it                                                                                                                     | not applicable | `module:ChartAxis/labelFit` | experimental |
| `maxLabelLines` | a positive whole number                               | the most lines a category label may wrap to                                                                                                                                       | 2              | `module:ChartAxis/labelFit` | experimental |
| full text       | the tick text from `formatTick` or the default        | the label's text before `truncate` and the fit change it; the tooltip shows it                                                                                                    | not applicable | `spec:AST-115`              | experimental |
| drawn text      | the full text after `truncate` and the fit            | the glyphs the axis draws for a label; it can be empty                                                                                                                            | not applicable | `module:ChartAxis/labelFit` | experimental |
| label slot      | a length per drawn label                              | the room a label may take along its edge: up to its kept neighbours and, for the end labels, the svg's edge                                                                       | not applicable | `module:ChartAxis/labelFit` | experimental |
| label room      | a total inset per category-axis edge                  | the edge's whole inset apart from any title allowance and the right edge's end-label gutter: the room the labels need, never below the base inset and never above the room cap    | the base inset | `module:ChartAxis/labelFit` | experimental |
| room cap        | the larger of the base inset and a share of the chart | the most label room an edge takes; the share is of the chart's height on a top or bottom edge and of its width on a left or right edge; the shares are tuned in code and evidence | not applicable | `module:ChartAxis/labelFit` | experimental |
| minimum keep    | a count of leading user-perceived characters          | the fewest content characters a flat shortened label keeps before the labels rotate; tuned in code                                                                                | not applicable | `module:ChartAxis/labelFit` | experimental |

## Behavioral contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                                            | Review state   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | -------------- |
| FR1  | This module MUST apply to every `ChartAxis` on a category axis, on any edge. On an explicit time x axis, `module:Chart/timeScale` FR9 uses FR3’s estimate, FR11’s access to shortened text and FR12’s text direction, not the category fit. A `ChartAxis` on any other continuous scale keeps its tick values, its one-line labels, its thinning (draft context: `component:ChartAxis` FR6) and its inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | DEC-2                                            | human decision |
| FR2  | A label's full text MUST be the text that `spec:AST-115` FR15 gives, before `truncate`. `truncate` MUST keep its current handling of every value (draft context: `component:ChartAxis` FR5): a positive count keeps that many content characters and adds an ellipsis when it shortens. The fit then works on that result: it can keep fewer content characters, it never restores a character that `truncate` removed, and it adds no second ellipsis. An empty full text draws nothing, with no ellipsis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | DEC-5; `spec:AST-115` FR15                       | human decision |
| FR3  | The fit MUST estimate each label's drawn width from its user-perceived characters, with the same per-script estimate that `module:Chart/axisTitle` FR5 uses, and MUST measure no text. A label MUST never split a user-perceived character and MUST never clip a glyph: it draws whole characters, then an ellipsis when it is shortened. FR3 limit: the estimate is a heuristic, so a glyph can still overlap or pass its slot outside the evaluated font and script conditions, such as with another font or weight, a font that loads after the chart draws, or browser zoom.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-1                                            | human decision |
| FR4  | On a top or bottom category axis without an explicit `maxTicks`, the labels MUST take the first of these forms that fits every label in its slot: (1) each label on one line; (2) labels wrapped at word boundaries (FR6) to at most the line limit (FR7); (3) labels shortened with an ellipsis, when each one keeps at least the minimum keep, or every content character it enters the fit with when it has fewer; (4) labels rotated, starting 45° from the axis line and steepened toward vertical until neighbouring rotated labels have a line's spacing between them, with the orientation FR12 gives, each one shortened with an ellipsis to the length that keeps it inside the label room and inside the svg; (5) only when vertical labels have less than a line's spacing, vertical labels thinned until they have it. A rotated label whose length budget holds not even one character with the ellipsis draws no glyph. Thinning keeps evenly spaced labels and keeps the last label when two or more labels show; when only one label shows, it is the first.                                                                                                                                                                                                                                                                                                                   | DEC-2, DEC-9                                     | human decision |
| FR5  | On a left or right category axis without an explicit `maxTicks`, the labels MUST stay horizontal and take the first of these forms that fits every label in its slot: (1) each label on one line in the label room; (2) labels wrapped at word boundaries to the lines the label's band holds, at most the line limit; (3) labels shortened with an ellipsis; (4) only when a band holds less than one line, labels thinned until each drawn label has a line. A label's band is the band it gets when each top or bottom edge with a category axis takes its room cap: the drawn band is never smaller, and a left or right label room does not depend on the top and bottom label rooms. A label whose room holds not even one character with the ellipsis draws no glyph. Thinning keeps labels as FR4 does.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-2, DEC-9                                     | human decision |
| FR6  | A label MUST wrap only at word boundaries. In text with spaces, a line breaks only at a space, and a word longer than its line ends that line with an ellipsis instead of breaking inside it or after a hyphen. In a script written without spaces, such as Chinese, Japanese or Thai, a line breaks at a word boundary for the provider locale (`architecture:internationalization` INV8); a word with no inner boundary is shortened like a long spaced word. Where the platform has no word segmentation, text in such scripts breaks between user-perceived characters, and only such text; the axis still draws.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | DEC-3                                            | human decision |
| FR7  | `maxLabelLines` MUST set the line limit of a wrapped label. A value that is not a positive whole number uses the default. The axis MUST clamp the limit to the lines its label room holds before it fits the labels; no other ceiling applies. A rotated label takes one line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-4                                            | human decision |
| FR8  | Without an explicit `maxTicks`, every drawn label MUST stay inside its slot: it does not overlap a neighbouring drawn label, and the first and last labels, flat or rotated, do not pass the svg's edge. Under any `maxTicks`, a drawn label MUST stay inside the label room and the svg. These hold within FR3's limit and for labels that draw a glyph.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | DEC-1, DEC-2                                     | human decision |
| FR9  | On an edge with a category axis, the edge's inset MUST be its label room, then the title allowance outside it when the edge has a title (`module:Chart/axisTitle` FR2). The label room is the room the labels need, at least the base inset and at most the room cap; the base inset is Chart's default or the caller's `margin`. On the right edge, the end-label gutter of `module:Chart/referenceLine` FR15 adds outside the edge's label room, or outside its base inset without a category axis, so the gutter never shares space with a right category axis's labels, or with a right numeric axis's tick labels that fit the base inset (`module:Chart/referenceLine` FR15 limit); the reported `margin` counts each once. Without a category axis, an edge keeps its base inset, apart from the right edge's end-label gutter. Two category axes on one edge share the larger room, and an axis that unmounts or stops being a category axis takes its room away. The chart keeps its outer size, and the plot gets smaller on that edge. The inset that `useChart()` reports as `margin` is the whole inset, the gutter included. A left or right edge's label room derives from the chart's outer width; a top or bottom edge's derives from the plot width left after the left and right insets, titles included. The first chart drawn at a known width already has its label room. | DEC-7, DEC-8; `module:Chart/referenceLine` DEC-5 | human decision |
| FR10 | An explicit `maxTicks` MUST keep its precedence over the automatic label set and its current handling of every value (draft context: `component:ChartAxis` FR4): the axis draws the labels `maxTicks` keeps and thins nothing further. The kept labels take FR4's or FR5's first form that fits every kept label in its slot, without the thinning form. When no form fits, they take the last one: rotated at vertical on a top or bottom axis, shortened on a left or right axis. Each kept label stays inside the label room and the svg, and neighbouring kept labels can overlap.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-7, DEC-9                                     | human decision |
| FR11 | When a label draws a glyph and its drawn text differs from its full text, the axis MUST show the full text in the tooltip Core shows for truncated text when a pointer that can hover rests on the label's target, or a touch or pen tap lands on it. The tooltip's surface, timing, placement, hover bridge and dismissal follow `component:Tooltip`. The target covers the label's estimated box and follows its position, lines and rotation. It does not cover the plot, and where neighbouring labels' estimated boxes do not overlap, it does not cover a neighbouring label's estimated box. A label drawn in full, or drawn with no glyph, has no target. FR11 gap: a keyboard user cannot open the tooltip to read a shortened label (WCAG 2.1.1). FR11 gap: on dense axes, such as rotated labels a line apart, a target is smaller than WCAG 2.5.8 asks; where kept labels overlap under an explicit `maxTicks`, their targets overlap too, and which label's full text a pointer opens there is not guaranteed. FR11 gap: a label with no glyph has no hover or tap access to its full text.                                                                                                                                                                                                                                                                                        | DEC-6; `component:Tooltip`; WCAG 1.4.13          | human decision |
| FR12 | The edges and the rotation MUST NOT depend on text direction (`design:bidirectionality` DR5), so the first drawn chart agrees with either direction (DR9). A rotated label's end sits at its tick, and the label extends away from the plot and toward the axis's left end: down and to the left on a bottom axis, which is a −45° turn at the first angle, and up and to the left on a top axis, which is a +45° turn, on a page of either direction. Each label takes its text direction from its full text by the rule `architecture:internationalization` INV11 gives a label that cuts its own text: a label with no right-to-left letter reads left to right, a label whose letters are all right-to-left reads right to left, and a label that mixes both scripts follows the page. Its characters keep their bidi order, and its ellipsis follows the kept characters at the end of the text in that direction. FR12 limit: as INV11 records, a mixed-script label led by the other script than the page's is cut at its start.                                                                                                                                                                                                                                                                                                                                                         | DEC-2; `architecture:internationalization` INV11 | human decision |

### Transformation and precedence order

- **ORD1 — Text.** `formatTick` or the default text (`spec:AST-115` FR15) gives the full text → `truncate` keeps its character count → the fit wraps, rotates or shortens the result.
- **ORD2 — Labels.** An explicit `maxTicks` selects the kept labels; otherwise every category keeps its label → FR4 or FR5 fits them → thinning applies only at FR4's or FR5's last form and never with an explicit `maxTicks`.
- **ORD3 — Inset.** The base inset of each edge → the label room of the left and right edges, from the chart's outer width → the right edge's end-label gutter outside its label room (`module:Chart/referenceLine` FR15) → the title allowance of the left edge → the label room of the top and bottom edges, from the plot width that remains → the title allowance of the bottom edge.

### Performance and resources

- **PR1 — Render-derived fit.** The fit, the label room and the target geometry derive from the labels, the scale and the chart's size. The axis measures no text, calls `formatTick` once per generated tick for a fit, and computes no geometry on pointer moves or animation frames. Label rooms settle before the chart paints. A left or right label room depends on the chart's size, the axis's own props and which edges have a category axis; a top or bottom label room depends also on the left and right label rooms. So once every chart and axis input to the fit stops changing, including the base insets, the titles, the locale and the calendar, and each removed axis has released its room, the label rooms settle in at most three more render passes that change a room. A chart whose label rooms equal its base insets takes no extra pass. The tooltip's input listeners and timers belong to `component:Tooltip`.

## Accessibility contract

- **AR1 — The data table keeps the category data.** When Chart renders its
  hidden data table, its row headers give each x category in the text
  `spec:AST-115` gives the table, whatever the axis draws. That text can
  differ from the axis's `formatTick` wording, and a category of a y band scale
  is not a row header.
- **AR2 — Text that reaches no other alternative.** AR2 gap: a shortened,
  thinned or glyph-less category label's full text reaches assistive
  technology through no other text when Chart renders no data table, such as
  above its cell limit or for a series without a value key, when the axis's
  wording differs from the table's, or when the category is on a y band scale.
- **AR3 — The tooltip adds no second accessible copy.** The tooltip of FR11
  adds no description association: no element gains an `aria-describedby` for
  it, and its content is not exposed beside the chart's alternative. Its
  target takes no focus and is hidden from assistive technology.
- **AR4 — Drawn text inside the chart image.** AR4 gap: where a browser
  exposes the axis's drawn text inside the chart image, a shortened label
  reads as its drawn text, ellipsis included. Whether the axis's drawn text is
  exposed at all is `component:ChartAxis` OQ1.

## Design relationships

| Anatomy or state  | Design requirement                                            | Representation authority      | Module contract |
| ----------------- | ------------------------------------------------------------- | ----------------------------- | --------------- |
| category label    | names its category; never overlaps; never clips a glyph       | human-selected (DEC-1, DEC-2) | FR3, FR4, FR8   |
| rotated label     | turns only when a flat shortened label keeps too little       | human-selected (DEC-2)        | FR4             |
| label placement   | the chart's edges and rotation stay physical in right-to-left | `design:bidirectionality` DR5 | FR12            |
| first drawn chart | the first drawn output agrees with the text direction         | `design:bidirectionality` DR9 | FR12            |

## Parent and system relationships

- `component:ChartAxis` (draft) owns the axis's scale, placement, tick text plumbing, edge line, tick marks, `truncate` (FR5) and `maxTicks` (FR4), and ordinary continuous density. This module refines its labels on a band scale. That record is draft context for the axis's whole and legacy API; it gives this module no authority. This module's FR1, FR2 and FR10 decide the continuous-axis, `truncate` and `maxTicks` behavior that this module keeps.
- `component:Chart` (draft) owns the base inset and the plot geometry. FR9 sets the inset on a category axis's edge.
- `module:Chart/axisTitle` (current) shares the per-script estimate (FR5 there) and the tooltip behavior (FR7 there), and its title allowance adds outside the label room.
- `spec:AST-115` owns the full text (FR13, FR15). Its FR10 keeps formats out of layout, except that a category axis's tick text sets its label fit and label room.
- `component:Tooltip` owns the truncation tooltip that FR11 shows; FR11 owns when a label shows it and where its target is.
- `architecture:internationalization` INV8 owns locale-sensitive word segmentation, which FR6 uses through the provider locale.
- `architecture:public-component-api` INV21: `maxLabelLines` is the only spelling of the line limit.
- `spec:AST-002` FR9 and FR10: the fit and the label room depend only on the axis's own props and Chart's context, so every composition of `axes` gets the same result.

## Verification map

| Contract  | Verification                                                                                                                                                 | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1       | `ChartAxis.test.tsx`                                                                                                                                         | a bottom and a left category axis; a bottom and a left non-time continuous axis with long tick text                                                                                                                                                                                                                                                                                                                                                                               | a non-time continuous axis that wraps, rotates, shortens or changes its inset fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR2       | `ChartAxis.test.tsx`                                                                                                                                         | `truncate` shorter than the minimum keep, longer than the fit, 0, negative and NaN; a full text that already ends in an ellipsis; `formatTick` with `truncate`; an empty and an all-empty label set                                                                                                                                                                                                                                                                               | a changed legacy `truncate` result, a restored character, a second ellipsis, an ellipsis on an empty label, or a tooltip without the text before `truncate` fails                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR3, FR8  | `ChartAxis.test.tsx`; real-browser capture with an independent detector of drawn glyph boxes                                                                 | Latin, CJK, Arabic and emoji labels on top, bottom, left and right axes, flat, wrapped and at several angles, at desktop and phone widths, light and dark, in the theme's font and its fallback                                                                                                                                                                                                                                                                                   | a split character, a clipped glyph, a runtime text measurement, an overlap without `maxTicks`, or a label past the svg or the label room in a tested font fails                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR4       | `ChartAxis.test.tsx`; real-browser capture                                                                                                                   | short labels; long multi-word labels at 1280, 960, 640 and 390 px; many categories in a narrow chart; a chart where vertical labels have no room; one and two categories; a tiny plot                                                                                                                                                                                                                                                                                             | a rotation while a flat shortened label keeps the minimum, a thinning while vertical labels fit, a lost last label, a single kept label other than the first, or a rotated label past the label room or the svg fails                                                                                                                                                                                                                                                                                                                                                         |
| FR5       | `ChartAxis.test.tsx`; real-browser capture                                                                                                                   | a heatmap's day rows; long row names; a short chart; a heatmap with a bottom or top category axis                                                                                                                                                                                                                                                                                                                                                                                 | a rotated left or right label, a thinning while each band holds a line, or label rooms that never settle, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR6       | `ChartAxis.test.tsx`                                                                                                                                         | spaced Latin with a hyphenated word; one long spaced word; Chinese, Japanese and Thai names with the provider locale; an unspaced word with no inner boundary; a runtime without word segmentation                                                                                                                                                                                                                                                                                | a break inside a spaced word or after a hyphen, a break inside a Thai word where boundaries exist, a character break in spaced text, or a crash without segmentation fails                                                                                                                                                                                                                                                                                                                                                                                                    |
| FR7       | `ChartAxis.test.tsx`                                                                                                                                         | `maxLabelLines` 1, 2, 5 and absent; 0, −1, 2.5, NaN; a short chart                                                                                                                                                                                                                                                                                                                                                                                                                | an invalid value that is not the default, a limit beyond the label room, or a wrapped rotated label fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR9       | `ChartAxis.test.tsx`; real-browser capture                                                                                                                   | short and long category sets on both band directions; a caller `margin` below and above the room cap's share; a bottom and a left title; two axes on one edge; an axis that unmounts or changes edge; a tooltip position; a chart too short for its labels; category axes on two edges, such as bottom and left; the render count while rooms settle; a covering end reference label beside a right category axis, and beside a right numeric axis whose ticks fit the base inset | an inset below the base inset, a label room above the room cap, a base inset counted twice, a title allowance inside the label room, a bottom room fitted to a width the left title then narrows, a stale room after an unmount, a reported `margin` without the label room or the end-label gutter, a gutter counted inside the label room, a gutter label that overlaps a right category tick label or a numeric tick label that fits the base inset, an outer size change, a first drawn chart at a known width without its label room, or an unbounded render count fails |
| FR10      | `ChartAxis.test.tsx`                                                                                                                                         | `maxTicks` 0, 1, 2 and larger with short and long labels; a `maxTicks` that forces close labels                                                                                                                                                                                                                                                                                                                                                                                   | a changed legacy `maxTicks` result, a further thinning, or a kept label past the svg or the label room fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR11, AR3 | `ChartAxis.test.tsx`; real-browser hover, tap, Escape, hover-bridge and keyboard runs; the accessibility tree while the tooltip is asserted open and visible | a wrapped, a flat and a rotated shortened label; a label drawn in full; a label with no glyph; a resize from shortened to full; an unmount; dense rotated labels; right-to-left; light and dark; desktop and phone                                                                                                                                                                                                                                                                | a tooltip on a label drawn in full or with no glyph, no tooltip on a shortened label, a tooltip with the drawn text, a target off the label or over the plot, a target over a neighbouring label's estimated box when the two estimated boxes do not overlap, a target left after a resize or an unmount, a target in the tab order or the accessibility tree, or a new `aria-describedby` fails                                                                                                                                                                              |
| FR12      | real-browser capture of drawn glyph positions                                                                                                                | a right-to-left page with Latin labels; a left-to-right page with Arabic and Hebrew labels; a label of digits and punctuation only; mixed-direction and wrapped labels with punctuation; a shortened mixed-script label led by the page's script, and one led by the other script; rotated labels on top and bottom axes                                                                                                                                                          | a mirrored edge or rotation, a top rotated label that extends into the plot, or an ellipsis drawn at the start of the text outside FR12's mixed-script limit fails                                                                                                                                                                                                                                                                                                                                                                                                            |
| AR1       | `ChartAxis.test.tsx`                                                                                                                                         | shortened labels with a data table                                                                                                                                                                                                                                                                                                                                                                                                                                                | a row header that shows the axis's drawn text in place of the table text `spec:AST-115` gives fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| AR4       | the accessibility tree in a real browser                                                                                                                     | a shortened category label on a bottom and a left axis                                                                                                                                                                                                                                                                                                                                                                                                                            | a change to whether the axis's drawn text is exposed, made without an owner decision on `component:ChartAxis` OQ1, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Decision log

### DEC-1 — The fit estimates label widths and never cuts a letter

**Reference:** `module:ChartAxis/labelFit/DEC-1`
**Decider:** `marie-lucas`, `2026-12-14`

A careful per-script estimate keeps the fit derived from props during render,
so the axis reads no layout to fit its labels. A label never shows part of a
glyph; it shortens with an ellipsis instead.

Rejected: measuring drawn text, and clipping a label to its slot, because measuring adds a layout pass and clipping cuts letters.

### DEC-2 — Category labels angle before they hide; ordinary continuous axes keep their thinning

**Reference:** `module:ChartAxis/labelFit/DEC-2`
**Decider:** `marie-lucas`, `2026-12-14`

A missing category label cannot be inferred from its neighbours, unlike a
missing number on a continuous axis. So a category axis keeps every label as
long as vertical labels fit, and turns labels before it thins them. A short
shortened label reads poorly, so the labels turn once a flat shortened label
would keep fewer than the minimum keep. The first turn is −45° on a bottom
axis; a top axis mirrors it, so labels extend away from the plot on both edges.
The last category keeps its label when two or more labels show. An ordinary continuous
axis keeps its thinning.

Rejected: thinning before shortening, because on narrow charts it shows fewer categories than an axis that shortens its labels.

### DEC-3 — Labels wrap at word boundaries only

**Reference:** `module:ChartAxis/labelFit/DEC-3`
**Decider:** `marie-lucas`, `2026-12-14`

A word broken across lines reads as two words. Spaced text breaks at spaces;
text written without spaces breaks at its words, so it still wraps.

Rejected: breaks inside spaced words, after hyphens, or between characters where word boundaries exist, because they split words.

### DEC-4 — `maxLabelLines` sets the line limit, default 2

**Reference:** `module:ChartAxis/labelFit/DEC-4`
**Decider:** `marie-lucas`, `2026-12-14`

The name follows Core's `maxLines`. Two lines fit most category names at
desktop widths without a tall axis. The room cap already bounds the lines, so
the prop has no ceiling of its own.

Rejected: a separate ceiling, because the room cap already limits the lines.

### DEC-5 — No switch for rotation or shortening; `truncate` keeps its character count

**Reference:** `module:ChartAxis/labelFit/DEC-5`
**Decider:** `marie-lucas`, `2026-12-14`

Rotation and shortening are what keep every category labelled, so the axis
applies them automatically. `truncate` keeps its meaning and its handling of
every value: it applies before the fit, and the tooltip shows the text before
it.

Rejected: a rotation prop and a shortening switch, because turning either off makes the axis thin categories instead.

### DEC-6 — A shortened label shows its full text in Core's truncation tooltip

**Reference:** `module:ChartAxis/labelFit/DEC-6`
**Decider:** `marie-lucas`, `2026-12-14`

A label that ends in an ellipsis stays readable: hovering or tapping it shows
the whole label, in the same tooltip Core shows for truncated text and Chart
shows for a shortened axis title.

Rejected: a native SVG `title`, because it shows unstyled after a browser delay and never on touch.

### DEC-7 — The labels' room grows up to a cap; `maxTicks` keeps its precedence

**Reference:** `module:ChartAxis/labelFit/DEC-7`
**Decider:** `marie-lucas`, `2026-12-14`

Wrapped and rotated labels need more room than one line. The inset grows to
fit them, never below the base inset and never above the larger of the base
inset and a share of the chart, so each edge's label room stays bounded.
An explicit `maxTicks` keeps its meaning: it decides the label set, and its
labels can overlap.

Rejected: a fixed larger inset, because it shrinks every plot.

### DEC-8 — Chart takes each category axis's label room from that axis

**Reference:** `module:ChartAxis/labelFit/DEC-8`
**Decider:** `marie-lucas`, `2026-12-15`

The label room depends on the axis's own text, `truncate`, line limit and
edge, which are axis props, while Chart owns the inset. So Chart takes each
edge's label room from the category axes that draw on it, whatever wraps them
in `axes`, and applies it before the chart paints.

Rejected: Chart deriving the room alone or from copies of the axis props, because it lacks the axis's text and edge, and copies give the props two spellings.

### DEC-9 — The fit also works on labels that `maxTicks` keeps

**Reference:** `module:ChartAxis/labelFit/DEC-9`
**Decider:** `marie-lucas`, `2026-12-15`

An explicit `maxTicks` decides which labels show. Wrapping, rotation and
shortening still help those labels fit, so the fit applies to them, and
nothing thins them further.

Rejected: no fit with an explicit `maxTicks`, because its long labels would overlap where the fit keeps them apart.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the tick text
contract, the parent's layout or render pass, the estimate's tuning, current
audit results or implementation steps. It links to their canonical owners.
