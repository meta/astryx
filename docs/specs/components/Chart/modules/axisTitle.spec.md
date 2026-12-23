---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/axisTitle
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-16
owners: [marie-lucas]
review_triggers:
  [public-api, behavior, layout, theming, accessibility, interaction]
verified_by:
  [
    packages/charts/src/Chart.test.tsx,
    packages/charts/src/internal/textFit.test.ts,
    packages/charts/src/internal/TruncationTarget.test.tsx,
  ]
parent_component: component:Chart
references:
  [
    spec:AST-002,
    architecture:public-component-api,
    design:bidirectionality,
    architecture:internationalization,
    module:Chart/referenceLine,
    module:Chart/trendLine,
    component:Text,
    component:Tooltip,
    spec:AST-017,
  ]
---

# Axis title module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/Chart.tsx",
    "packages/charts/src/axisTitle.tsx",
    "packages/charts/src/internal/textFit.ts",
    "packages/charts/src/internal/TruncationTarget.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `ChartProps` gains `bottomAxisTitle?: string` and `leftAxisTitle?: string`. Core's message catalog gains one message for each edge's entry in the chart's description.                                                                                                                                                                                                                                                                                                                                                  |
| Behavior                | A non-empty title draws centered on its edge, in a title allowance that Chart adds to that edge's base inset. The left title is rotated. A title shortened with an ellipsis shows its full text in Core's truncation tooltip on hover or tap. The chart's accessible description reads the subtitle, then the bottom title, then the left title, each with its edge named.                                                                                                                                              |
| End-user impact         | People reading a chart see what the bottom and left axes measure, such as "Revenue (USD)". A title too long for its edge ends in an ellipsis, and hovering or tapping it shows the whole title. Screen reader users hear it in the chart's description, for example "Left axis: Revenue (USD)". A chart with no axis title looks and reads as before.                                                                                                                                                                   |
| Builder impact          | Optional. A caller sets `bottomAxisTitle` or `leftAxisTitle` on Chart; it works however the caller composes `axes`. A caller-supplied `margin` stays the base inset. Titles for the top and right edges are not offered. A second y axis (an extra display of the shared y scale on the right edge) or a top x axis is not recommended; Astryx does not block either.                                                                                                                                                   |
| Compatibility/readiness | Additive. A chart with no axis title keeps its plot size, its DOM and its accessible description. A chart that gains a title keeps its outer size, and its plot shrinks on that edge. FR5 names a limit. FR7 gap: a keyboard user cannot open the tooltip.                                                                                                                                                                                                                                                              |
| Review checks           | Reject a title that changes a chart without one; an allowance taken from inside the base inset; a reported `margin` without the allowance; a title or allowance that depends on whether a ChartAxis renders on its edge; a description that drops the subtitle, reorders the entries, repeats an entry, or reads a shortened title; a mirrored edge in right-to-left; a second spelling of the same titles; a tooltip on a title drawn in full; a native title tooltip on an axis title; a duplicated accessible title. |
| Governing rules         | DEC-1 to DEC-7; `spec:AST-002` FR9, FR10, FR15; WCAG 1.4.13 and 2.5.8; `architecture:public-component-api` INV21; `design:bidirectionality` DR5 and DR9; `architecture:internationalization` INV11; `component:Tooltip` (the truncation tooltip); `module:Chart/referenceLine` AR1 and `module:Chart/trendLine` AR1 (the subtitle is the chart image's description).                                                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

An axis title names the quantity or unit an axis measures, such as "Revenue
(USD)" or "Response time (ms)". Without one, a reader infers the measure from
the tick values and the chart's title or subtitle. This module contracts the
titles of the bottom and left edges: their props, the room Chart reserves for
them, their placement and fit, and how they reach assistive technology.

## Compatibility and migration

- Released default preserved: `yes`; a chart with no axis title renders and reads as before
- Compatibility class: additive; a chart that gains a title keeps its outer size and gets a smaller plot on that edge
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `bottomAxisTitle` and `leftAxisTitle` props of Chart and their empty value (FR1).
- The title allowance and how it adds to an edge's base inset (FR2).
- Drawing a title independently of the edge's axis (FR3), its placement and rotation (FR4) and its fit (FR5).
- The titles' part of the chart's accessible description (AR1).
- The full-title tooltip of a shortened title and its target (FR7, AR2).

**Does not own / non-goals**

- Tick generation, tick text, density and truncation — owned by `component:ChartAxis`.
- The default base inset, the plot geometry, the svg's accessible name and the subtitle's place as its description — owned by `component:Chart` (draft context; no current record decides them).
- The hidden data table and its column headers — owned by `component:Chart`; an axis title does not rename a column.
- Titles for the top and right edges — not offered.
- A y scale per edge: Chart has one x scale and one y scale, and a left or right ChartAxis draws the same y scale.
- The tooltip's surface, timing, placement and dismissal — owned by `component:Tooltip`, as the truncation tooltip of `component:Text` FR4 uses them.
- Wrapped or multi-line titles and a title style option — uncontracted.

## Public API and concepts

| Concept           | Closed values or states                          | Meaning                                                                                         | Default         | Owner                    | Stability    |
| ----------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------- | --------------- | ------------------------ | ------------ |
| `bottomAxisTitle` | a string                                         | what the bottom edge measures; its entry in the chart's description                             | none            | `module:Chart/axisTitle` | experimental |
| `leftAxisTitle`   | a string                                         | what the left edge measures; its entry in the chart's description                               | none            | `module:Chart/axisTitle` | experimental |
| selected title    | a non-empty `bottomAxisTitle` or `leftAxisTitle` | a title that owns its allowance and its description entry, whether or not any of its glyphs fit | none            | `module:Chart/axisTitle` | experimental |
| base inset        | the default or `margin`, per edge                | the inset of an edge without its title allowance                                                | Chart's default | `component:Chart`        | experimental |
| title allowance   | one fixed length per titled edge                 | room for one line of title text outside the base inset; its value is tuned in code and evidence | none            | `module:Chart/axisTitle` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Basis                                            | Review state   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | -------------- |
| FR1 | A non-empty `bottomAxisTitle` or `leftAxisTitle` MUST be a selected title. A selected title owns its allowance (FR2) and its description entry (AR1) even when the plot is too small to draw any of its glyphs. An absent or empty title draws nothing, adds no allowance and adds nothing to the accessible description.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-2                                            | human decision |
| FR2 | On an edge with a selected title, the plot inset MUST be the edge's label room (`module:ChartAxis/labelFit` FR9), which is the base inset on an edge without a category axis, plus the title allowance. The chart's outer size stays the same, and the plot shrinks by the allowance, down to a zero-size plot. The inset that `useChart()` reports as `margin` is that total, so the plot clip, the pointer layer and the tooltip position from it. Tick labels that fit inside the label room do not reach the allowance; under a caller's base inset, whether the tick labels fit depends on that inset and the tick text. The allowance is derived during render from Chart's props.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-1                                            | human decision |
| FR3 | A selected title MUST reserve its allowance and draw, subject to FR5's case in which no glyph fits, whether or not a ChartAxis renders on its edge, however `axes` is composed. Chart draws no ticks and no edge line for a title.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | DEC-2; `spec:AST-002` FR9, FR10                  | human decision |
| FR4 | A title MUST be centered along the plot's extent on its edge, inside the title allowance. The bottom title runs horizontally. The left title is rotated 90° counterclockwise and reads bottom to top. The edge and the rotation do not depend on text direction (`design:bidirectionality` DR5), so the first drawn chart agrees with either direction (DR9). The title's characters keep their bidi order, in the text direction FR5 gives the title.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-3                                            | human decision |
| FR5 | A title MUST draw on one line and never split a user-perceived character. Chart estimates the title's drawn width with a conservative per-script estimate and measures no text. When the estimate exceeds the plot's extent on its edge, the title draws the most leading complete characters for which the combined estimate of those characters and the ellipsis fits the extent, then the ellipsis; when not even one character fits with the ellipsis, it draws no glyph. The drawn title takes its text direction from its full text by the rule `architecture:internationalization` INV11 gives a label that cuts its own text: a title with no right-to-left letter reads left to right, a title whose letters are all right-to-left reads right to left, and a title that mixes both scripts follows the page. The ellipsis follows the retained characters, at the end of the text in that direction. The accessible description keeps the full title. FR5 limit: the estimate is a heuristic, so actual glyph containment is not guaranteed outside the evaluated font and script conditions, such as with another font or weight, a font that loads after the chart draws, or browser zoom. FR5 limit: as INV11 records, a mixed-script title led by the other script than the page's is cut at its start. | DEC-3; `architecture:internationalization` INV11 | human decision |
| FR6 | A chart with no selected title MUST keep its plot size, its reported `margin`, its DOM and its accessible description.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-1                                            | settled        |
| FR7 | When FR5 shortens a title and draws an ellipsis, Chart MUST show the full title in the tooltip Core shows for truncated text when a pointer that can hover rests on the title's target, or a touch or pen tap lands on it. The tooltip's surface, timing, placement, hover bridge and dismissal follow `component:Tooltip`. The target is centered on the drawn shortened title and follows its position and rotation. Along the title it covers the title's estimated length (FR5); across it, the title allowance. It takes no pointer input from the plot, the tick labels or the other title, and as a touch target it meets WCAG 2.5.8 by size or by spacing. FR5's estimate is a heuristic, so a painted glyph past the estimated length can fall outside the target. A title that FR5 draws in full, or draws with no glyph, has no target and shows no tooltip. FR7 gap: a keyboard user cannot open the tooltip to read a shortened title (WCAG 2.1.1).                                                                                                                                                                                                                                                                                                                                                      | DEC-5; `component:Tooltip`; WCAG 1.4.13, 2.5.8   | human decision |

### Transformation and precedence order

- **ORD1 — Inset.** Resolve each edge's base inset from the default and the caller's `margin` → take a category axis's label room in its place (`module:ChartAxis/labelFit` FR9) → add the right edge's end-label gutter outside it (`module:Chart/referenceLine` FR15) → add the title allowance on each edge with a selected title → derive the plot size and the reported `margin` from the totals.
- **ORD2 — Description.** The subtitle, when present → the bottom title's entry → the left title's entry.

### Performance and resources

- **PR1 — Render-derived geometry.** The allowance, the fit and the target's geometry derive during render from the title text and the plot's extent. Axis titles measure no text and compute no geometry on pointer moves or animation frames. The tooltip's input listeners and timers belong to `component:Tooltip`.

## Accessibility contract

- **AR1 — Each selected title is named in the chart's description.** The svg
  keeps its accessible name (`title` or the derived default). Its accessible
  description is the subtitle, when present, then the bottom title's entry,
  then the left title's entry. An entry is a localized phrase that names the
  edge and gives the full title, for example "Bottom axis: Month" and "Left
  axis: Revenue (USD)". The phrases come from Core's message catalog. Each
  selected title has exactly one entry, and each entry keeps its element id
  while its title stays selected. The subtitle keeps its place as the
  caller's description, so the guidance of `module:Chart/referenceLine` AR1
  and `module:Chart/trendLine` AR1 holds. The title text drawn inside the
  chart image is not the description source, because FR5 can shorten it.
- **AR2 — The tooltip adds no second accessible copy.** The tooltip of FR7
  adds no description association and no second accessible copy of the
  title: no element gains an `aria-describedby` for it, and its content is
  not exposed beside the title that AR1 gives. Its target takes no focus and
  is hidden from assistive technology. The full title reaches assistive
  technology through AR1.

## Design relationships

| Anatomy or state   | Design requirement                                      | Representation authority            | Module contract |
| ------------------ | ------------------------------------------------------- | ----------------------------------- | --------------- |
| axis title text    | names the axis measure; text contrast in light and dark | unsettled; no current design record | FR4, FR5        |
| left title reading | rotated along the axis                                  | human-selected (DEC-3)              | FR4             |
| title placement    | the chart's edges stay physical in right-to-left        | `design:bidirectionality` DR5       | FR4             |
| first drawn chart  | the first drawn output agrees with the text direction   | `design:bidirectionality` DR9       | FR4             |

## Parent and system relationships

- `component:Chart` (draft) owns the base inset, the plot geometry, the svg's accessible name and the subtitle's place in its description. No current record decides them. This module adds the title allowance to its inset and the title entries to its description.
- `component:ChartAxis` (draft) owns the axis's ticks, labels, edge line and tick marks. This module does not change ChartAxis.
- `module:Chart/referenceLine` AR1 and `module:Chart/trendLine` AR1 send callers to the subtitle for the chart image's description. AR1 keeps the subtitle first, so that guidance holds.
- `spec:AST-002` FR9 and FR10: the titles depend only on Chart's own props, so every composition of `axes` gets the same result.
- `architecture:public-component-api` INV21: the two props are the only spelling of an axis title.
- `component:Tooltip` owns the truncation tooltip that FR7 shows: its surface, its timing, its placement, its hover bridge and its dismissal. FR7 owns when a title shows it and where its target is.
- `spec:AST-017` FR21: FR7 uses Core's existing truncation-tooltip behavior, and the package boundary to it follows FR21.

## Verification map

| Contract | Verification                                                                                            | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `Chart.test.tsx`                                                                                        | each title; an empty title; no title; a selected title on a plot too small for any glyph                                                                                                                                                                                                                                                                                                                                                                                          | an empty title that draws, adds an allowance or a description entry fails; a selected title that loses its allowance or its entry when no glyph fits fails                                                                                                                                                                                                  |
| FR2      | `Chart.test.tsx`; real-browser capture                                                                  | default inset; a caller `margin` on the titled edge and on another edge; a height too small for the plot; a zero plot; tooltip and pointer coordinates on a titled chart                                                                                                                                                                                                                                                                                                          | an allowance inside the base inset, an outer size change, a reported `margin` without the allowance, or a tooltip off its point fails                                                                                                                                                                                                                       |
| FR3      | `Chart.test.tsx`                                                                                        | a ChartAxis given directly; ChartAxis inside a wrapper component; a conditional axis; no ChartAxis on the titled edge                                                                                                                                                                                                                                                                                                                                                             | a title or allowance that changes with the composition, or ticks drawn for a title, fails                                                                                                                                                                                                                                                                   |
| FR4      | `Chart.test.tsx`; real-browser capture                                                                  | both edges; a mixed-sign bottom axis; a categorical y axis; left-to-right and right-to-left; light and dark; desktop and phone widths                                                                                                                                                                                                                                                                                                                                             | a title off the plot's center, a clockwise left title, or a mirrored edge in right-to-left fails                                                                                                                                                                                                                                                            |
| FR5      | `Chart.test.tsx`; real-browser capture                                                                  | a title that fits; long Latin, CJK, Arabic and emoji titles at desktop and phone widths, measured against the drawn text in the theme's font; a plot too small for one character; a shortened left-to-right title on a right-to-left page; a shortened right-to-left title on a left-to-right page; a shortened title of digits, emoji and punctuation only on a page of each direction; a shortened mixed-script title led by the page's script, and one led by the other script | a split character, a missing ellipsis, an ellipsis drawn at the start of the title's text (such as "…Monthly recurr") outside FR5's mixed-script limit, checked in the drawn glyph positions and not only in the logical text, a drawn title past the plot's ends in a tested font and script, a runtime text measurement, or a shortened description fails |
| FR6      | `Chart.test.tsx`                                                                                        | untitled charts with and without a caller `margin` and a subtitle                                                                                                                                                                                                                                                                                                                                                                                                                 | any change to the plot size, the reported `margin`, the svg attributes or the description fails                                                                                                                                                                                                                                                             |
| FR7      | `Chart.test.tsx`; real-browser hover, tap and keyboard runs                                             | a shortened bottom and left title; a title drawn in full; a title that draws no glyph; a title that goes from shortened to full to no glyph as the chart resizes; a chart that unmounts; a side legend; right-to-left; light and dark; desktop and phone; the pointer moving from the title onto the tooltip; Escape; a tap that opens and a tap outside that closes                                                                                                              | a tooltip on a title drawn in full, no tooltip on a shortened title, a tooltip that shows the shortened text, a native title tooltip on an axis title, a target off the drawn title or over the plot, a tick label or the other title, a target that stays after a resize or an unmount, or a target below WCAG 2.5.8 fails                                 |
| AR2      | `Chart.test.tsx`; the accessibility tree in a real browser, taken while the tooltip is open and visible | a shortened title whose tooltip is open by hover, and by tap                                                                                                                                                                                                                                                                                                                                                                                                                      | a new `aria-describedby`, a second accessible copy of the title, a target in the tab order or the accessibility tree, or a snapshot without an asserted open tooltip fails                                                                                                                                                                                  |
| AR1      | `Chart.test.tsx`; the accessibility tree in a real browser                                              | subtitle and both titles; titles without a subtitle; a shortened title; a title that changes; a localized catalog                                                                                                                                                                                                                                                                                                                                                                 | a title before the subtitle, the left entry before the bottom one, a missing edge name, a repeated entry, a shortened title or an unstable id fails                                                                                                                                                                                                         |

## Decision log

### DEC-1 — Chart adds a title allowance to the base inset of each titled edge

**Reference:** `module:Chart/axisTitle/DEC-1`
**Decider:** `marie-lucas`, `2026-12-14`

The allowance goes outside the base inset, so a base inset that fits the tick
labels keeps fitting them, and the chart keeps its outer size. It is derived
from props during render, so the first drawn chart already has it.

Rejected: an allowance inside `margin`, because a margin that fits the ticks would then overlap the title.

### DEC-2 — Axis titles are two Chart props, one per edge: `bottomAxisTitle` and `leftAxisTitle`

**Reference:** `module:Chart/axisTitle/DEC-2`
**Decider:** `marie-lucas`, `2026-12-14`

Chart owns its inset and its description, so it owns the titles: they work
however the caller composes `axes`, and each edge has at most one title by
its shape. The props name edges, as `ChartAxis` `position` does, and read like
Chart's `title` and `subtitle`. Only the bottom and left edges have titles,
because a second y axis, an extra display of the shared y scale on the right
edge, or a top x axis is not recommended. Titles for the
top and right edges are not offered; adding them would be additive.

Rejected: a per-edge object prop, x and y props, and a `title` on ChartAxis that registers with Chart, because the object read poorly, x and y fix an edge mapping the names hide, and registration costs extra renders and lifetime work.

### DEC-3 — A title is centered on its edge; the left title is rotated; a long title is shortened

**Reference:** `module:Chart/axisTitle/DEC-3`
**Decider:** `marie-lucas`, `2026-12-14`

A centered title names the whole axis. A rotated left title takes only a
narrow allowance beside the plot, which matters most at phone widths. One
line keeps the allowance fixed, and an estimate keeps the fit derived from
props, like the allowance.

Rejected: a horizontal left title above the axis, a wrapped title, and a measured fit, because the first needs its own top allowance beside a top legend, the second makes the allowance depend on the text, and chart layout reads no layout.

### DEC-4 — Each title follows the subtitle in the chart's description, with its edge named

**Reference:** `module:Chart/axisTitle/DEC-4`
**Decider:** `marie-lucas`, `2026-12-14`

The chart image hides its drawn text from assistive technology, so each title
joins the description that screen readers read, after the caller's subtitle.
The entry names the edge: edge words match the physical-edge props and stay
meaningful when no ChartAxis is drawn on that edge.

Rejected: titles alone, because a listener cannot tell which axis a title names.

### DEC-5 — A shortened title shows its full text in Core's truncation tooltip

**Reference:** `module:Chart/axisTitle/DEC-5`
**Decider:** `marie-lucas`, `2026-12-14`

A title that ends in an ellipsis stays readable: hovering or tapping it shows
the whole title, in the same tooltip Core shows for truncated text, so it
looks, times and dismisses like every truncated label in Astryx, in light and
dark and in right-to-left. The target follows FR5's estimate, so Chart reads
no layout to place it.

Rejected: a native SVG `title` and ChartTooltip, because the first shows unstyled after a browser delay and never on touch, and the second shows the data under the plot pointer.

### DEC-6 — The title code ships with Chart

**Reference:** `module:Chart/axisTitle/DEC-6`
**Decider:** `marie-lucas`, `2026-12-17`

Chart draws its axis titles in its first render, so the code that fits and
draws them ships with Chart and does not load later. A page whose chart has
no title carries that code too, about 2 KB of gzipped JavaScript in a
representative measurement.

Rejected: a separate import for titles, because it adds a public entry point.

### DEC-7 — Where a browser cannot segment text, a title fits whole or draws no glyph

**Reference:** `module:Chart/axisTitle/DEC-7`
**Decider:** `marie-lucas`, `2026-12-17`

FR5 never splits a user-perceived character. Where a browser has no
`Intl.Segmenter`, the fit cannot find those characters, so it treats the
whole title as one: the title draws in full when it fits and draws no glyph
when it does not.

Rejected: shortening at code points there, because that can split a flag, a
joined emoji or a combining mark.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, tick behavior,
the parent's layout or render pass, current audit results or implementation
steps. It links to their canonical owners.
