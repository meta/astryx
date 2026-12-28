---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/referenceLine
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas]
review_triggers: [public-api, behavior, theming, accessibility]
verified_by:
  [
    packages/charts/src/marks/referenceLine.test.tsx,
    packages/charts/src/marks/marks.test.tsx,
    apps/storybook/stories/charts/Annotations.stories.tsx,
  ]
parent_component: component:Chart
references: [spec:AST-002, spec:AST-115]
---

# Reference line module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/marks/referenceLine.tsx",
    "packages/charts/src/marks/annotationLabel.tsx",
    "packages/charts/src/marks/annotationLabelMetrics.tsx",
    "packages/charts/src/domainHint.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `ReferenceLineOptions` is a union of a horizontal shape (`y`, `y2`) and a vertical shape (`x`, `x2`) that share the style options. `x` and `x2` take a number or a category string. The type rejects `x` or `x2` beside `y` or `y2`, and `x2` without `x`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Behavior                | A finite number places on an ordinary linear x axis; a time axis also requires the Date range; an exact category string places on a categorical x axis. `x` alone draws a vertical line, and two valid ends shade the x range between them; a category range covers its categories whole. A finite `y` draws a horizontal line, and a finite `y2` beside it shades the y range. A non-null `x2` with no position draws the `x` line and warns in development. An automatic numeric axis range includes every value the mark draws. Under a finite explicit domain on a numeric axis, a line whose value lies outside the domain draws nothing, label included, and a range draws only its part inside the domain. The line, edges and fill default to `--color-data-neutral`; the label is 12px `--color-text-secondary` text with no badge, on a `--color-background-surface` halo that keeps it readable over a mark. A vertical line, and a range edge that would cross its label, stop short of the label. The plot keeps its size.                                                                                                                                 |
| End-user impact         | People reading a chart over time see a window, such as a maintenance window, an outage or a deploy freeze, as a shaded x range, also on a categorical axis. On an automatic axis, the axis range includes a reference beyond the data, so its line is drawn; it can sit at the edge of the plot. On a fixed axis, a reference outside the range shows no label at the plot edge. Reference labels are readable secondary text in light and dark mode, also where a label sits over a bar or a line, and the plot keeps its full width.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Builder impact          | Optional. A caller passes `x2` to shade an x range, or a category string to place a vertical line or range on a categorical axis, and states what the range means in the chart's `subtitle`. A canary caller that passes `x` with `y`, extends or merges into `ReferenceLineOptions`, passes a `Pick`, `Omit` or `Partial` of it back in, sets `x` on it later, or reads `options.x` as a number migrates (see Compatibility and migration).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Compatibility/readiness | Behavior change (DEC-3): on an automatic numeric axis, a chart whose reference lies beyond its data gets a wider axis range; under a finite explicit domain, a horizontal or numeric vertical line outside the domain no longer draws its label at the plot edge, and a vertical line in the dot inset past a fixed x domain, which was visible, no longer draws. A reference draws as before when its values lie inside the data's extent on an automatic axis, or inside the domain under a finite explicit one. A value in the automatic range's headroom, beyond the data, now widens that range, and a range that leaves a fixed domain now stops at the domain's end, also inside the inset a numeric x axis leaves for overhanging dots. A string `x` is new, and an options variable that carried an extra `x2` now draws the range. Appearance change (DEC-4, DEC-5, DEC-6): the default line, edge and fill color, the label's size, color and placement, the badge's removal, and the halo under every label's text; a `color` the caller passes no longer colors the label. Source-compatibility break for canary callers: see Compatibility and migration. |
| Review checks           | Reject a reference that adds a palette slot, legend item, tooltip row, table column or pointer point; a reference value that an automatic axis range leaves out, or that changes a fixed range; a line or label drawn for a value outside a finite explicit domain, also inside the inset a numeric x axis leaves; reference values passed as data keys; a numeric-string or date coercion; a number placed on a categorical axis or a string on a linear one; a category range that stops at the band edges; an edge line drawn for an end outside the plot; a range label drawn in a plot too small for it; a label drawn on a badge, in the line color, or in a raw color or size; a label without its halo, a halo in another color, or a box behind a label; a vertical line or range edge that runs through its label; a gutter or any other change to the plot's insets; a value format option.                                                                                                                                                                                                                                                                  |
| Governing rules         | DEC-1; DEC-2; DEC-3; DEC-4; DEC-5; DEC-6; DEC-7; `spec:AST-115` FR2 (utility marks take no format); `spec:AST-002`. Context, not basis: `component:Chart` FR4 (draft).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

This table is a review projection; the body below is authoritative.

## Intent

Charts over time often mark a window: a maintenance window, an outage, a
deploy freeze or a campaign. A reader needs to see which x values fall inside
it. `referenceLine` shades a y range between `y` and `y2`; this module gives it
the same range on the x axis, between `x` and `x2`. Time-of-day, day and month
values are often categories, so `x` and `x2` also name categories.

A reference marks a value the reader needs to see, so the mark also takes part
in the chart's axis ranges: an automatic numeric range includes it, and a
fixed range that leaves it out shows nothing of it.

This record contracts the option shapes, where `x` and `x2` place, the
vertical line, the x range, the horizontal line, the y range, their labels,
their default paint and how a reference takes part in the axis ranges.

## Compatibility and migration

- Released default preserved: `no` for a reference that lies beyond the data
  on an automatic numeric axis, whose axis range now includes it. Also `no`
  for a horizontal or numeric vertical line outside a finite explicit domain,
  and for a y range that lies wholly outside a fixed `yDomain`, only touches
  its end, or has equal ends outside it: these now draw nothing where they
  drew a label at the plot edge, and a numeric vertical line whose value falls
  in the inset a numeric x axis leaves past a fixed domain for overhanging
  dots, which was visible there, now draws nothing too (DEC-3). Otherwise
  `yes` for references without a usable `x2`: references whose values lie
  inside the data's extent on an automatic axis, or inside the domain under a
  finite explicit one, keep their output, except that a range that leaves a
  fixed domain now stops at the domain's end; a variable that carried an extra
  `x2` (assignable before, ignored) now draws the range; an inline `x2` was
  already a type error. A string `x` was not type-valid and drew nothing; it
  now places on a category (FR3). `no` for every reference's paint: the
  default line, edge and fill color (FR13), the label style and the badge (FR14), the horizontal label's place beside its line (FR10), a vertical line that stops short of its label (FR3), a range edge that stops short of its label (FR7), and the halo under every label (FR15) (DEC-4, DEC-5, DEC-6, DEC-7)
- Compatibility class: a runtime behavior change for the references above
  (DEC-3) and for an options variable that carried an extra `x2`, which now
  draws the range; no public type or option is added; a source-compatibility
  break for canary callers:
  - an object with `x` beside `y` or `y2`, which the type accepted, now fails
    the type check;
  - `ReferenceLineOptions` is a type alias of a union, so an interface that
    extends it and declaration merging into it stop compiling;
  - `Partial<ReferenceLineOptions>` keeps both shapes but makes the vertical
    shape's `x` optional, so a partial vertical object can lack `x`, and
    `referenceLine` does not accept the type;
  - a `Pick` or `Omit` over `ReferenceLineOptions` that keeps `x2`, or keeps
    `x` with `y` or `y2`, merges the two shapes into one type that
    `referenceLine` does not accept, such as
    `Omit<ReferenceLineOptions, 'color'>`,
    `Omit<ReferenceLineOptions, 'y' | 'y2'>` or
    `Pick<ReferenceLineOptions, 'x' | 'x2'>`; one that keeps no axis field,
    only `y` and `y2` (either or both), or `x` alone still passes;
  - a variable declared as `ReferenceLineOptions` without `x` takes the
    horizontal shape, so a later write to its `x` fails;
  - code that reads `options.x` from a `ReferenceLineOptions` as a number must
    also handle a string
- Migration decision: a caller that wants the former line color passes it as
  `color`; the label stays secondary text. A caller that passes `x` with `y` keeps the horizontal
  line by removing `x`; a caller whose options variable carries an extra `x2`
  keeps the single line by removing `x2`; a caller that extends the options
  uses an intersection type with `ReferenceLineOptions`, which composes the
  alias; declaration merging has no replacement; a caller with partial options
  completes or narrows them to one shape, with `x` for a vertical reference,
  before it passes them; a caller that picks or omits fields uses a
  distributive projection (`T extends unknown ? Omit<T, K> : never`, and the
  same for `Pick`) that retains the required `x` whenever it retains `x2`, or
  restores `x` before it passes the options; a caller that sets `x` later
  builds the options in one expression with `x`

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The shapes of `ReferenceLineOptions` and the order the mark reads them in
  when a caller bypasses the type (FR1).
- Where `x` and `x2` place on each kind of x axis (FR2).
- The vertical line (FR3), the x range (FR4), how the plot limits the range
  (FR5), the fallback and diagnostic for an `x2` with no position (FR6) and
  the range label (FR7).
- That a reference adds nothing to the data surfaces (FR8).
- The horizontal line, the y range and their label (FR10).
- The default paint of the line, edges and fill (FR13), the label's text style (FR14), and the halo under every label (FR15).
- Which reference values count toward an automatic axis range (FR11), and
  what draws under a finite explicit domain (FR12).

**Does not own / non-goals**

- The x scale, its padding and the clip rectangle, and how an automatic axis
  range combines its values with the baseline, the headroom and nicening —
  owned by `component:Chart`; this mark supplies its values only.
- A public way for other series to widen the axis ranges — out of scope.
- Which surfaces skip utility marks — owned by `component:Chart`.
- A range limited on both axes (a rectangle) — out of scope; the type rejects
  `x` with `y`.
- Dates, parsed time values and numeric strings as positions — out of scope;
  the mark does not coerce a value.
- Text for the range in the tooltip, the data table or an accessible
  description — uncontracted; `spec:AST-115` FR2 gives utility marks no format.
- Which marks a label covers is read from the chart's resolved marks; the
  marks' geometry is owned by each mark's record.

## Public API and concepts

| Concept           | Closed values or states                                                           | Meaning                                                                                                                                                                                                               | Default                                                            | Owner                        | Stability    |
| ----------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------- | ------------ |
| `x`               | a number or a string; FR2 decides whether it has a position                       | the vertical line's x, or one end of the x range                                                                                                                                                                      | none                                                               | `module:Chart/referenceLine` | experimental |
| `x2`              | as `x`; only with `x`                                                             | the other end of the x range                                                                                                                                                                                          | none (a line)                                                      | `module:Chart/referenceLine` | experimental |
| `y`, `y2`         | numbers; never with `x` or `x2`                                                   | the horizontal line, or the y range between them                                                                                                                                                                      | none                                                               | `module:Chart/referenceLine` | experimental |
| `color`           | a CSS color                                                                       | the stroke and the range fill; it takes no palette slot and does not color the label                                                                                                                                  | none: the line, edges and fill paint `--color-data-neutral` (FR13) | `module:Chart/referenceLine` | experimental |
| `strokeWidth`     | a finite number, at least 0                                                       | the width of the line and of the range edges                                                                                                                                                                          | `1`                                                                | `module:Chart/referenceLine` | experimental |
| `strokeDasharray` | an SVG dash pattern                                                               | the dash pattern of the line and of the range edges                                                                                                                                                                   | `'6 3'` (dashed)                                                   | `module:Chart/referenceLine` | experimental |
| `label`           | a string                                                                          | the text of one label                                                                                                                                                                                                 | none                                                               | `module:Chart/referenceLine` | experimental |
| `labelPosition`   | `'start'`, `'end'`                                                                | for a vertical reference, the bottom (`'start'`) or the top (`'end'`) of the plot; for a horizontal one, its left (`'start'`) or right (`'end'`) end                                                                  | `'end'`                                                            | `module:Chart/referenceLine` | experimental |
| `bandOpacity`     | a number from 0 to 1                                                              | the opacity of a range fill, for the y range and the x range                                                                                                                                                          | `0.1`                                                              | `module:Chart/referenceLine` | experimental |
| category step     | derived from the x scale                                                          | the part of the plot one category owns: its band plus half the gap on each side of it                                                                                                                                 | —                                                                  | `module:Chart/referenceLine` | internal     |
| domain hint       | written by `referenceLine()` when it is built; read by `component:Chart`'s layout | the extent of the values a reference draws, which an automatic numeric axis range includes; package-internal, not exported, and read only from a definition whose type is still the mark's (see Implementation notes) | —                                                                  | `module:Chart/referenceLine` | internal     |

## Behavioral contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Basis                                                      | Review state |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------ |
| FR1  | `ReferenceLineOptions` MUST accept a horizontal shape, with optional `y` and `y2`, or a vertical shape, with `x` and an optional `x2`; both shapes take the same style options. The type MUST reject `x` or `x2` beside `y` or `y2`, and `x2` without `x`. The type does not reject every incomplete shape: a horizontal shape without `y` type-checks and draws nothing. When a caller bypasses the type, a non-null `y` takes the horizontal branch whatever `x` holds; otherwise a non-null `x` takes the vertical branch, and a `y2` without `y` is ignored.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-1                                                      | settled      |
| FR2  | A value MUST place only by the kind of x axis. On a linear x axis a finite number places at its scale position. On an opted-in time axis both numeric ends are also subject to the Date range in `module:Chart/timeScale` FR2. A Date object or string is not a numeric reference. On a categorical x axis a string places on the category with exactly that name. Every other value has no position: a string on a linear axis, a number on a categorical axis, a string that names no category of the axis, and a number that is not finite. The mark does not coerce a numeric string, a date or any other value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-2                                                      | settled      |
| FR3  | With `x` and no `x2`, the mark MUST draw one line over the full plot height, dashed by default: at the scale position of a number, or at the center of a category's band, where that category's points and bars are centered. Its label is centered on the line, at the top of the plot for `'end'` and at its bottom for `'start'`, and clamped inside the plot; it has no fit check. With a label, the line stops `--spacing-1` short of the label's box, so the dash never crosses the text. FR15 draws the label on a halo. A numeric `x` outside a finite explicit domain draws nothing, label included (FR12). An `x` with no position draws nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                       | current behavior (numeric); DEC-2 (category); DEC-3; DEC-5 | settled      |
| FR4  | With `x` and `x2` that both have a position, the mark MUST fill the x range between them over the full plot height with `color` at `bandOpacity`, with an edge line at each end, dashed by default. On a linear axis the range runs from the smaller scale position to the larger one; two equal numbers draw the one line of FR3. On a categorical axis the range covers whole categories, both ends included: from the start of the earlier category's step to the end of the later category's step, and one category named twice fills its full step. For two valid ends, their order does not change the result.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-1; DEC-2                                               | settled      |
| FR5  | The fill MUST cover only the part of the range that is visible: on a numeric axis, the part inside the axis's domain; on a categorical axis, the whole range, which lies inside the plot. On a numeric axis the mark draws an edge line only for an end inside the domain, including an end on its border, and draws no edge where the domain cuts the range. A range whose visible part has no positive width, because it lies outside the domain or only touches its border, draws nothing: no fill, no edge and no label.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | DEC-1; DEC-3                                               | settled      |
| FR6  | A time end outside the Date range has no position for this rule. When `x` has a position, a nullish `x2`, an untyped `null` included, MUST count as absent, and the mark draws the line of FR3 with no warning. A non-null `x2` with no position MUST be ignored, as a `y2` is: the mark draws the line of FR3 and, in development, warns once per key while the Core warning module stays loaded (normally once per page). When `x` has no position, the mark draws nothing and does not warn, whatever `x2` holds.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-1                                                      | settled      |
| FR7  | With `label`, an x range MUST draw at most one label. Its preferred position is centered on the part of the range inside the plot, at the top of the plot for `'end'` and at its bottom for `'start'`; the position is then clamped inside the plot with a 2px horizontal inset. The range draws no label when the plot is narrower than the label's box plus 4px, or shorter than its line box. The box width is estimated from the label's character count, so a long label or wide glyphs can overflow it. A range edge that would cross the label's box stops `--spacing-1` short of it, and FR15 draws the label on a halo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-1; DEC-5                                               | settled      |
| FR8  | A reference line or range MUST NOT take a palette slot, or add a legend item, tooltip row, data-table column or pointer point. It changes only an automatic axis range (FR11); it never changes the plot's insets.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `spec:AST-115` FR2; DEC-1; DEC-3; DEC-5                    | settled      |
| FR9  | The mark MUST take no value format.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `spec:AST-115` FR2                                         | settled      |
| FR10 | With a finite `y`, the mark MUST draw one line across the full plot width at `y`'s scale position, dashed by default. With a finite `y2` beside it, the mark fills the y range between them across the plot width with `color` at `bandOpacity` and draws an edge line at `y` and at `y2`; two equal values draw the empty fill and the two coincident lines they draw today. A `y2` that is not finite is ignored, with no warning. A `y` that is not finite draws nothing. The label's end sits at the plot's right end for `'end'`, and its start at the plot's left end for `'start'`. Its line box sits `--spacing-1` above the `y` line, or `--spacing-1` below it when the space above is shorter than the line box, and is clamped inside the plot; it has no fit check. FR15 draws the label on a halo. What draws under a finite explicit y domain is FR12.                                                                                                                                                                                                                             | current behavior; DEC-4                                    | settled      |
| FR11 | Each value the mark draws MUST count toward an automatic numeric axis range the same way a data value does: a finite `y`, and a finite `y2` beside it, toward the automatic y range; a finite numeric `x`, and a finite numeric `x2` beside it, toward an automatic numeric x range. On a time axis only valid numeric ends inside the Date range join the automatic extent, without nicening. An invalid first end contributes neither hint; an invalid second contributes no hint of its own. Reference hints never enter the time-bar gap. On other numeric axes values join the data extent before the baseline, headroom and nicening that `component:Chart` applies, so the scale includes them; a reference that lands on the range's end can sit at the plot's edge, as a data value would. A value the mark does not draw counts toward nothing: a value that is not finite, a `y2` without a finite `y`, an `x2` without a finite numeric `x`, an `x` or `x2` when a non-null `y` takes the horizontal branch (FR1), and a category string. A categorical x axis does not change.       | DEC-3                                                      | settled      |
| FR12 | A finite explicit `yDomain`, or a finite explicit `xDomain` when the chart applies it to a numeric x scale, MUST win over reference values. For time axes the explicit window must also satisfy `module:Chart/timeScale` FR3. What draws is decided by value against that domain, read from its low end to its high end whichever order the caller gives, with both ends included. A horizontal line whose `y`, or a numeric vertical line whose `x`, lies outside the domain draws nothing, label included. A range draws only its part inside the domain, cut at the domain's end with no edge line there, and keeps its label rule (FR7, FR10); a range with distinct ends whose intersection with the domain has no positive length draws nothing. Equal ends inside the domain follow FR4 and FR10; equal ends outside it draw nothing, as a line there does. A value outside the domain stays outside when it maps into the inset that a numeric x axis leaves for marks that overhang their points. A value out of the domain is not a value with no position: it raises no warning (FR6). | DEC-3                                                      | settled      |
| FR13 | With no `color`, the line, the range edges and the range fill MUST paint `--color-data-neutral`; the fill keeps `bandOpacity`. A `color` the caller passes paints the line, edges and fill, and never the label.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-4; DEC-6                                               | settled      |
| FR14 | Every label MUST draw as text in `--color-text-secondary` at the supporting text style (`--text-supporting-size`, `--text-supporting-weight`, `--text-supporting-leading`), with no badge in the line color and no outline other than FR15's halo. No fill or box draws behind a label; the halo is the only paint under its text. Its line box sets the label's height for every placement and fit rule in this record.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-4                                                      | settled      |
| FR15 | Every label MUST draw its text on a halo: a 3px `--color-background-surface` stroke with round joins, which the text paints under its glyphs (`paint-order: stroke`). Where the label lies over a mark, the halo hides the part of the mark next to each glyph, so the text reads against the halo; elsewhere the mark stays visible between and around the glyphs. No box is measured or drawn for it. The label keeps its place (FR3, FR7, FR10) and the plot keeps its insets. FR15 limit: the chart paints its series in `series` order, so a mark listed after the label's reference or trend line, an SVG mark or `dotGLInteractive`, paints over the label and its halo; `dotGL`, `heatmapGL` and `streamGL` paint above annotation labels wherever they are listed.                                                                                                                                                                                                                                                                                                                       | DEC-5; DEC-7                                               | settled      |

A category's step is centered on its band. It is as wide as the band plus the
gap between two bands, so two ranges on adjacent categories meet without a gap
or an overlap, and a range covers the bars of its categories whole. Where the
axis has no gap between bands, the step is the band.

## Implementation notes

Non-normative. The contract above does not depend on these choices; they name
the internal seam that this record's approval covers.

- `withDomainHint` stores the extent of the values a reference draws, `{axis,
lo, hi}`, as an own enumerable property of the mark's definition under the
  registered key `@astryxdesign/charts/domain-hint/v1`, with the mark type that
  wrote it. `domainHintOf` returns it only when the definition still has that
  type, so object spread copies it and a definition retyped as another mark
  has none.
- The layout reads the y hint only when no finite `yDomain` applies, and the
  x hint only on an automatic numeric x scale. Time axes apply FR2 and FR11 to the original ends before using any hint.

## Accessibility contract

- **AR1 — The meaning goes in the chart's own description.** The range exposes
  no values to assistive technology and adds no column to the hidden data
  table. Its documentation and examples state what the range marks and which x
  values it covers in the chart's `subtitle`, which the chart links to the
  chart image through `aria-describedby` as its description, or in visible text
  beside the chart. The label drawn inside the chart image is not that
  description.

- **AR2 — Labels meet text contrast.** In Core's defaults and in Neutral, a
  label meets 4.5:1 in light and dark mode against its halo (FR15), which is
  the paint next to each glyph, also where the label lies over a mark. Its own
  vertical line or x range edge never crosses it (FR3, FR7). A mark painted
  over an annotation label (any mark listed after it in `series`, and `dotGL`,
  `heatmapGL` and `streamGL` always) is outside this requirement.

## Design relationships

| Anatomy or state | Design requirement                                                 | Representation authority | Module contract           |
| ---------------- | ------------------------------------------------------------------ | ------------------------ | ------------------------- |
| range fill       | the fill leaves the marks under it readable in light and dark      | DEC-6                    | FR4, FR13                 |
| range edges      | the edges meet non-text contrast against the plot                  | unsettled                | FR4                       |
| line and edges   | a default that stands out from the plot and the series             | DEC-4                    | FR13                      |
| label            | label text meets text contrast in light and dark, also over a mark | DEC-4; DEC-5             | FR3, FR7, FR14, FR15, AR2 |

A color that a story or a caller passes does not decide the default.

## Parent and system relationships

- `component:Chart` owns the x scale and its padding, the clip rectangle, the
  automatic domains, the surfaces that skip utility marks and the render pass.
- `spec:AST-115` FR2 gives utility marks no value format.

## Verification map

Tests named below are in `referenceLine.test.tsx` unless the row names another file. Expected pixels come from literal scales worked out by hand: five categories over a 520px plot (step 100, band 80, first band at 20), a gapless axis (step 104), and a linear axis pinned to [0, 10] (52px per unit).

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Representative states                                                                                                                                                                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | "rejects a reference on both axes and x2 without x" (compiler `@ts-expect-error` assertions); "draws the horizontal reference when a caller bypasses the type"; "ignores a y2 without y when a caller bypasses the type"                                                                                                                                                                                                                                                                                                                                                        | `x` with `y`; `x2` with `y2`; `x2` alone; `x` with `x2`; `y` with `y2`; untyped `x`, `x2` and `y`; untyped `x` and `y2`                                                                                                                                                                                                                          | accepting a rejected shape fails the type check (an unused directive); an `x` that wins over `y`, or a `y2` that changes the vertical branch, fails                                                                                |
| FR2      | "draws nothing for an unknown category or a number"; "places the category string and not the number"; "draws nothing for a string or a non-finite x"                                                                                                                                                                                                                                                                                                                                                                                                                            | a number on a categorical axis; an unknown category; numeric-string categories with a number and with the string; a numeric string, a category, `NaN` and `Infinity` on a linear axis                                                                                                                                                            | any of them that draws, or a coerced number that finds a numeric-string category, fails                                                                                                                                            |
| FR3      | "draws a single category x at the center of its band"; "centers the label on a single category line"; `marks.test.tsx` "draws a vertical dashed line at a numeric x on a linear scale"; FR12 rows for a numeric `x` outside the plot                                                                                                                                                                                                                                                                                                                                            | a category `x` with and without a label; a numeric `x`; a labelled line at the top and at the bottom of the plot                                                                                                                                                                                                                                 | a category line off the band center, a changed numeric line, or a dash that crosses the label's box, fails                                                                                                                         |
| FR4      | "covers whole categories from the first step start to the last step end"; "gives the same range when x2 comes before x"; "covers one whole category when x and x2 name it"; "uses the band as the step on an axis with no gap between bands"; "fills from the smaller scale position to the larger one"; "draws one line for equal numeric ends"; real-browser capture                                                                                                                                                                                                          | three categories; reversed categories; one category twice; a gapless axis; a numeric range in both orders; equal numbers                                                                                                                                                                                                                         | band edges instead of the step, no order normalisation, or a zero-width fill for equal numbers, fails                                                                                                                              |
| FR5      | "clips the fill to the plot and draws no edge for an end outside it"; "draws nothing, and no label, for a range entirely outside the plot"; "draws nothing for a range that only touches the plot edge"; "cuts a range at the domain end without a warning for that end"; "draws nothing for a value in the inset a dot leaves past the domain"                                                                                                                                                                                                                                 | one end left of the domain; both ends right of it; a range ending on the left border; a range starting on the right border; a range past a fixed domain; a range into a dot inset                                                                                                                                                                | a fill past the domain, an edge synthesized at the domain end, or a fill, edge or label for a range with no positive width inside the domain, fails                                                                                |
| FR6      | "ignores an x2 that names no category and draws the line at x"; "ignores a non-finite x2 and draws the line at x"; "warns in development when a supplied x2 has no position"; "does not warn for an absent x2 or for two valid ends"; "treats a null x2 as absent and does not warn for an invalid x"                                                                                                                                                                                                                                                                           | an unknown category, a number on a categorical axis, `NaN` and a string on a linear axis as `x2`; absent and untyped `null` `x2`; an invalid `x` with an invalid `x2`; two valid ends; equal numbers                                                                                                                                             | a dropped fallback line, a missing warning, or a warning for an absent or `null` `x2` or for an invalid `x`, fails                                                                                                                 |
| FR7      | "centers the label on the range at the top of the plot by default"; "puts the label at the bottom of the plot for start"; "centers the label on the part of the range inside the plot"; the five "x range label fit" tests                                                                                                                                                                                                                                                                                                                                                      | top and bottom; a range cut by the plot edge; a plot exactly 4px wider than the label's box (draws) and one 0.5px narrower than that (no label); a plot exactly as tall as the label's line box (draws, top 0) and one 1px shorter (no label); the bottom right corner clamp                                                                     | a label not centered on the visible part, a label in a plot too small for it, a strict fit bound, or a range edge that crosses the label's box, fails                                                                              |
| FR8      | "resolves no points and is a utility mark"; "adds no legend item or data-table column"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | derived legend; table headers; with a horizontal and a vertical reference                                                                                                                                                                                                                                                                        | a reference that adds a legend item or table column fails. Tooltip rows and pointer points are covered by the empty `resolve` result and the utility classification that `component:Chart` reads, not by a rendered pointer test   |
| FR9      | `marks.test.tsx` type assertion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `ReferenceLineOptions`                                                                                                                                                                                                                                                                                                                           | adding `formatValue` fails the type check                                                                                                                                                                                          |
| FR10     | "draws a horizontal line across the plot with its label at the end"; "puts the horizontal label at the start"; "shades the y range with edges at y and y2"; "keeps two coincident lines for equal y values"; "ignores a non-finite y2 and draws the line"; `marks.test.tsx` horizontal tests                                                                                                                                                                                                                                                                                    | `y` alone with `'end'` and `'start'`; `y` with `y2` in both orders; equal values; `NaN` `y2`                                                                                                                                                                                                                                                     | a moved line or label, or a changed output for equal values, fails                                                                                                                                                                 |
| FR11     | "grows the automatic y range to a y above the data"; "grows the automatic y range to a y below the data"; "includes y2 in the automatic y range"; "grows a bar chart range from its zero baseline to the reference" (categorical bars); "gives a reference the headroom a data value gets"; "grows an automatic numeric x range to x and x2"; "counts no value the mark does not draw"; "ignores a numeric hint on a categorical x axis"; "keeps the hint on a shallow copy of the same mark"; "ignores the hint on a definition retyped as another mark"; real-browser capture | `y` above and below the data on a line chart; a reference above categorical bars; a y range beyond the data; the same chart with the value as data; `x` and `x2` beyond a numeric axis; `NaN`, a lone `y2`, an `x2` beside a string `x`, an untyped `x` beside `y`, a category; a shallow copy of the mark; a definition retyped as another mark | a reference left out of the automatic range, a range different from the same value as data, or a counted value the mark does not draw, fails; the oracle is the chart with the value as a data series                              |
| FR12     | "keeps a fixed y range and draws nothing for a y outside it"; "keeps a fixed x range and draws nothing for an x outside it"; "draws a line on the border of a fixed range"; "clips the y range to the plot and draws no edge outside it"; "draws nothing for a y range only touching the plot edge"; "draws nothing for a value in the inset a dot leaves past the domain"; "cuts a range at the domain end without a warning for that end"; "reads a descending fixed y domain by its values"; "reads a single-value fixed y domain by its value"                              | `y` above and below a fixed y range, with a label; a numeric `x` beyond a fixed x range, with a label; `y` and `x` on the border; a partial y range; a value in a 20px dot inset; a descending domain; a single-value domain                                                                                                                     | a line or label for a value outside the domain, a value in the inset that draws, a fixed range that moves, a border value that does not draw, a descending domain read as empty, or a warning for an end outside the domain, fails |
| FR13     | "paints the default line, edges and fill in the data neutral color"; "keeps a caller color off the label"; real-Chromium computed stroke and fill                                                                                                                                                                                                                                                                                                                                                                                                                               | no `color`, a line and a range; a caller `color` with a label                                                                                                                                                                                                                                                                                    | another line, edge or fill default, a fill without `bandOpacity`, or a label in the caller color fails                                                                                                                             |
| FR14     | "draws the label as secondary supporting text with no badge"; real-Chromium computed fill, font size and weight                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | horizontal, vertical and range labels; Core's defaults and Neutral, light and dark                                                                                                                                                                                                                                                               | a badge in the line color, an outline in another color, a fill or box behind a label, the line color on the text, or another size fails                                                                                            |
| FR15     | "draws the label on a halo in the surface color, with no backing box, where it covers a bar"; "draws the same halo on a label that covers nothing"; real-Chromium captures over bars, a dense line, an area's stroke and a candlestick's wick, and the contrast of each label against its halo                                                                                                                                                                                                                                                                                  | a target the last bar crosses; a target above every bar; a vertical label over a tall bar; labels over a dense line, an area stroke and a candlestick wick; Core's defaults and Neutral, light and dark, desktop and phone                                                                                                                       | a label without its halo, a halo in another color, width or join, a box behind a label, a label under 4.5:1 against its halo, or a changed plot inset, fails                                                                       |
| AR1      | "keeps the subtitle as the chart image description"; story documentation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | a chart with a subtitle and a labelled x range; the Annotations x-range story                                                                                                                                                                                                                                                                    | a chart image whose `aria-describedby` does not resolve to the subtitle fails                                                                                                                                                      |
| AR2      | real-Chromium contrast of each label against its halo color, and of the halo against the marks under it                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | horizontal, vertical and range labels on the bare page, on a bare card and over marks; Core's defaults and Neutral, light and dark                                                                                                                                                                                                               | a ratio under 4.5:1 for a label against its halo fails; a mark painted over an annotation label (FR15 limit) is not measured                                                                                                       |

## Decision log

### DEC-1 — An x range is `referenceLine` with `x2`, as a y range is `referenceLine` with `y2`

**Reference:** `module:Chart/referenceLine/DEC-1`
**Decider:** `marie-lucas`, `2026-12-02`

`referenceLine` takes `x2` beside `x`, the same way it takes `y2` beside `y`,
and shades the range between them with the same fill, edges and opacity. The
options have one horizontal and one vertical shape, so the type rejects a
reference on both axes instead of picking one at run time. A non-null `x2`
that has no position keeps the line, as `y2` does, and warns in development.
The mark's render is a plain function inside the chart's render, so the
warning uses Core's once-per-key warning, not a hook.

Rejected: a separate range mark, because it duplicates the `y` and `y2` range that `referenceLine` already draws.

### DEC-2 — On a categorical axis, `x` and `x2` name categories and a range covers whole categories

**Reference:** `module:Chart/referenceLine/DEC-2`
**Decider:** `marie-lucas`, `2026-12-02`

A window on a categorical time axis needs a category as its end. A string
names a category, a number names a linear position, and neither crosses to the
other kind of axis, so a numeric `x` on a categorical axis still draws nothing.
A range covers whole categories, from the start of the first one's step to the
end of the last one's step, so the bars of the categories in the window sit
inside it whole.

Rejected: a numeric-only `x2`, because a window on a categorical time axis then has no position.
Rejected: a range that stops at the band edges, because two adjacent windows then leave a gap that belongs to neither.

### DEC-3 — A reference counts toward an automatic axis range; outside a fixed range it draws nothing

**Reference:** `module:Chart/referenceLine/DEC-3`
**Decider:** `marie-lucas`, `2026-12-08`

A reference marks a value the reader needs to see. On an automatic numeric
axis, the axis range includes every value the mark draws, as it does for a
trend line's values, so the scale includes the line; it can sit at the plot's
edge. Only a fixed axis range can leave a reference out. There the caller's
range wins, decided by value against that domain, and a line outside it draws
nothing, label included, because a label without its line labels nothing the
reader can see. A range shows its part inside the domain. The horizontal line
and the y range follow the same rule as the vertical ones.

The Decider's words: "If the axis range is automatic, wouldn't the axis range
grow to encompass that reference line? It should only be a problem for fixed
axis ranges, in which case the label shouldn't show if the line itself it out
of range."

Rejected: a label clamped at the plot edge for a line outside the plot, because it labels a line the reader cannot see.
Rejected: a fixed axis range that grows to include a reference, because the caller fixes the range on purpose.

### DEC-4 — The line paints data neutral; the label is secondary text

**Reference:** `module:Chart/referenceLine/DEC-4`
**Decider:** `marie-lucas`, `2026-12-22`

A reference line is a dashed line in the data neutral color, so it stands out
from the plot in light and dark mode and stays distinct from the categorical
series. Its label is supporting text in the secondary text color, as the
visualization guides style annotation labels, so it meets text contrast. The
label uses the supporting text size, as Astryx Charts' tick and legend labels
do. A caller's line color does not reach the label, so a pale or saturated
line color cannot make the label unreadable.

Rejected: `--color-border-emphasized` with a 10px badge in the line color, because the label fails 4.5:1 in both modes.

### DEC-5 — A label that covers a mark draws on a backing

**Reference:** `module:Chart/referenceLine/DEC-5`
**Decider:** `marie-lucas`, `2026-12-23`
**Superseded in part by:** `module:Chart/referenceLine/DEC-7` (a halo under
the label's text replaces the backing)

A reference label stays on the chart at the end of its line, or at the top or
bottom of a vertical line or range. Where it would cover a bar, a point or a
line, it draws on a surface-colored backing, so it reads against the backing
instead of the mark. A vertical line stops short of its label, so its dash
never crosses the text. The chart reserves no extra room for labels, so the
plot keeps its size.

The Decider's words: "I don't this we should have a gutter if we don't have
one today. We should use the "backing" option and show the label on the
chart." On the room for the label: "I don't think we should add special room
for the label."

Rejected: a gutter past the plot's end, because a chart gains room it does not have today.

### DEC-7 — A halo under the text replaces the label backing

**Reference:** `module:Chart/referenceLine/DEC-7`
**Decider:** `marie-lucas`, `2026-12-25`

Every annotation label draws its text on a halo in the surface color, so it
reads over a bar, a line, an area's stroke or a candlestick's wick under it.
The halo needs no measured box and no test of the marks under a label, so it
adds no code to the chart or to its data marks.

The Decider's words: "The halo would be satisfactory and reusing the helper
seems like the right call."

A reference line without a label still loads the label module and the hidden
probe that measures the label's text style and spacing, because the line
imports them whether or not it has a label. The Decider accepted that cost on
2026-12-28: "Keep measuring, accept the cost."

Rejected: a surface-colored backing sized to the label's box where it covers a
mark, because every chart then loads the code that tests each mark against the
label's box.

Rejected: placing labels with Core's supporting text values and no probe,
because a reader's larger text then grows past the label's box, so a label at
the plot's edge clips and its own line reaches into it.

### DEC-6 — A range paints one color

**Reference:** `module:Chart/referenceLine/DEC-6`
**Decider:** `marie-lucas`, `2026-12-23`

With no `color`, a range's fill takes the data neutral color of its line and
edges, so one color paints the whole reference.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the x scale,
the render pass, current audit results or implementation steps. It links to
their canonical owners.
