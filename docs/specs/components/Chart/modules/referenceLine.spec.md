---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/referenceLine
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-03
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
  "paths": ["packages/charts/src/marks/referenceLine.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `ReferenceLineOptions` is a union of a horizontal shape (`y`, `y2`) and a vertical shape (`x`, `x2`) that share the style options. `x` and `x2` take a number or a category string. The type rejects `x` or `x2` beside `y` or `y2`, and `x2` without `x`.                                                                                                                                                                                                         |
| Behavior                | A finite number places on a linear x axis; an exact category string places on a categorical x axis. `x` alone draws a vertical line. Two valid ends shade the x range between them, in either order; a category range covers its categories whole. The fill is limited to the plot, and a range with no fill inside the plot draws nothing. A non-null `x2` with no position draws the `x` line and warns in development.                                          |
| End-user impact         | People reading a chart over time see a window, such as a maintenance window, an outage or a deploy freeze, as a shaded x range, also on a categorical axis. Existing horizontal lines, y ranges and numeric vertical lines that supply no usable `x2` draw as before.                                                                                                                                                                                              |
| Builder impact          | Optional. A caller passes `x2` to shade an x range, or a category string to place a vertical line or range on a categorical axis, and states what the range means in the chart's `subtitle`. A canary caller that passes `x` with `y`, extends or merges into `ReferenceLineOptions`, passes a `Pick`, `Omit` or `Partial` of it back in, sets `x` on it later, or reads `options.x` as a number migrates (see Compatibility and migration).                       |
| Compatibility/readiness | At run time, existing horizontal and numeric vertical references that don't supply a usable `x2` keep their output; a variable that carried an extra `x2` (assignable before, ignored) now draws the range; an inline `x2` was already a type error. A string `x` is new. Source-compatibility break for canary callers: see Compatibility and migration.                                                                                                          |
| Review checks           | Reject a range that adds a palette slot, legend item, tooltip row, table column or pointer point; a range that changes a domain; a numeric-string or date coercion; a number placed on a categorical axis or a string on a linear one; a category range that stops at the band edges; an edge line drawn for an end outside the plot; a range badge drawn in a plot too small for it; a change to the horizontal or numeric vertical badge; a value format option. |
| Governing rules         | DEC-1; DEC-2; `spec:AST-115` FR2 (utility marks take no format); `spec:AST-002`. Context, not basis: `component:Chart` FR4 (draft).                                                                                                                                                                                                                                                                                                                                |

This table is a review projection; the body below is authoritative.

## Intent

Charts over time often mark a window: a maintenance window, an outage, a
deploy freeze or a campaign. A reader needs to see which x values fall inside
it. `referenceLine` shades a y range between `y` and `y2`; this module gives it
the same range on the x axis, between `x` and `x2`. Time-of-day, day and month
values are often categories, so `x` and `x2` also name categories.

This record contracts the vertical reference: the option shapes, where `x`
and `x2` place, the vertical line, the x range and its badge. The horizontal
line and the y range keep their current behavior and are uncontracted here.

## Compatibility and migration

- Released default preserved: `yes` for references without a usable `x2`:
  existing horizontal and numeric vertical references that don't supply a
  usable `x2` keep their output; a variable that carried an extra `x2`
  (assignable before, ignored) now draws the range; an inline `x2` was already
  a type error. A string `x` was not type-valid and drew nothing; it now places
  on a category (FR3)
- Compatibility class: additive at runtime, except an options variable that
  carried an extra `x2`, which now draws the range; a source-compatibility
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
- Migration decision: a caller that passes `x` with `y` keeps the horizontal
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
  the range badge (FR7).
- That the vertical reference adds nothing to the data surfaces and domains
  (FR8).

**Does not own / non-goals**

- The horizontal line and the y range — current behavior, uncontracted.
- The x scale, its padding and the clip rectangle — owned by
  `component:Chart`.
- Which surfaces skip utility marks — owned by `component:Chart`.
- A range limited on both axes (a rectangle) — out of scope; the type rejects
  `x` with `y`.
- Dates, parsed time values and numeric strings as positions — out of scope;
  the mark does not coerce a value.
- Text for the range in the tooltip, the data table or an accessible
  description — uncontracted; `spec:AST-115` FR2 gives utility marks no format.
- The appearance of the range (fill color, opacity, edges) and of its badge —
  unsettled design; see Design relationships.

## Public API and concepts

| Concept           | Closed values or states                                     | Meaning                                                                               | Default                          | Owner                        | Stability    |
| ----------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------- | ------------ |
| `x`               | a number or a string; FR2 decides whether it has a position | the vertical line's x, or one end of the x range                                      | none                             | `module:Chart/referenceLine` | experimental |
| `x2`              | as `x`; only with `x`                                       | the other end of the x range                                                          | none (a line)                    | `module:Chart/referenceLine` | experimental |
| `y`, `y2`         | numbers; never with `x` or `x2`                             | the horizontal line, or the y range between them                                      | none                             | `module:Chart/referenceLine` | experimental |
| `color`           | a CSS color                                                 | the stroke, the range fill and the label color; it takes no palette slot              | `var(--color-border-emphasized)` | `module:Chart/referenceLine` | experimental |
| `strokeWidth`     | a finite number, at least 0                                 | the width of the line and of the range edges                                          | `1`                              | `module:Chart/referenceLine` | experimental |
| `strokeDasharray` | an SVG dash pattern                                         | the dash pattern of the line and of the range edges                                   | `'6 3'` (dashed)                 | `module:Chart/referenceLine` | experimental |
| `label`           | a string                                                    | the text of one badge                                                                 | none                             | `module:Chart/referenceLine` | experimental |
| `labelPosition`   | `'start'`, `'end'`                                          | for a vertical reference, the bottom (`'start'`) or the top (`'end'`) of the plot     | `'end'`                          | `module:Chart/referenceLine` | experimental |
| `bandOpacity`     | a number from 0 to 1                                        | the opacity of a range fill, for the y range and the x range                          | `0.1`                            | `module:Chart/referenceLine` | experimental |
| category step     | derived from the x scale                                    | the part of the plot one category owns: its band plus half the gap on each side of it | —                                | `module:Chart/referenceLine` | internal     |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Basis                                        | Review state |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------ |
| FR1 | `ReferenceLineOptions` MUST accept a horizontal shape, with optional `y` and `y2`, or a vertical shape, with `x` and an optional `x2`; both shapes take the same style options. The type MUST reject `x` or `x2` beside `y` or `y2`, and `x2` without `x`. The type does not reject every incomplete shape: a horizontal shape without `y` type-checks and draws nothing. When a caller bypasses the type, a non-null `y` takes the horizontal branch whatever `x` holds; otherwise a non-null `x` takes the vertical branch, and a `y2` without `y` is ignored.                                                     | DEC-1                                        | settled      |
| FR2 | A value MUST place only by the kind of x axis. On a linear x axis a finite number places at its scale position. On a categorical x axis a string places on the category with exactly that name. Every other value has no position: a string on a linear axis, a number on a categorical axis, a string that names no category of the axis, and a number that is not finite. The mark does not coerce a numeric string, a date or any other value.                                                                                                                                                                    | DEC-2                                        | settled      |
| FR3 | With `x` and no `x2`, the mark MUST draw one line over the full plot height, dashed by default: at the scale position of a number, or at the center of a category's band, where that category's points and bars are centered. Its badge is centered on the line, at the top of the plot for `'end'` and at its bottom for `'start'`, and clamped inside the plot. The badge has no fit check, and it draws clamped inside the plot also when a numeric `x` lies outside the plot. An `x` with no position draws nothing.                                                                                             | current behavior (numeric); DEC-2 (category) | settled      |
| FR4 | With `x` and `x2` that both have a position, the mark MUST fill the x range between them over the full plot height with `color` at `bandOpacity`, with an edge line at each end, dashed by default. On a linear axis the range runs from the smaller scale position to the larger one; two equal numbers draw the one line of FR3. On a categorical axis the range covers whole categories, both ends included: from the start of the earlier category's step to the end of the later category's step, and one category named twice fills its full step. For two valid ends, their order does not change the result. | DEC-1; DEC-2                                 | settled      |
| FR5 | The fill MUST cover only the part of the range inside the plot. The mark draws an edge line only for an end inside the plot, including an end on its border, and draws no edge where the plot cuts the range. A range whose part inside the plot has no positive width, because it lies outside the plot or only touches its border, draws nothing: no fill, no edge and no badge.                                                                                                                                                                                                                                   | DEC-1                                        | settled      |
| FR6 | When `x` has a position, a nullish `x2`, an untyped `null` included, MUST count as absent, and the mark draws the line of FR3 with no warning. A non-null `x2` with no position MUST be ignored, as a `y2` is: the mark draws the line of FR3 and, in development, warns once per key while the Core warning module stays loaded (normally once per page). When `x` has no position, the mark draws nothing and does not warn, whatever `x2` holds.                                                                                                                                                                  | DEC-1                                        | settled      |
| FR7 | With `label`, an x range MUST draw at most one badge. Its preferred position is centered on the part of the range inside the plot, at the top of the plot for `'end'` and at its bottom for `'start'`; the position is then clamped inside the plot with a 2px horizontal inset. The range draws no badge when the plot is narrower than the badge plus 4px, or shorter than the badge. The badge width is estimated from the label's character count, so a long label or wide glyphs can overflow it.                                                                                                               | DEC-1                                        | settled      |
| FR8 | The vertical line and the x range MUST NOT change a domain, take a palette slot, or add a legend item, tooltip row, data-table column or pointer point. A range outside the data's x domain does not widen the axis.                                                                                                                                                                                                                                                                                                                                                                                                 | `spec:AST-115` FR2; DEC-1                    | settled      |
| FR9 | The mark MUST take no value format.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `spec:AST-115` FR2                           | settled      |

A category's step is centered on its band. It is as wide as the band plus the
gap between two bands, so two ranges on adjacent categories meet without a gap
or an overlap, and a range covers the bars of its categories whole. Where the
axis has no gap between bands, the step is the band.

## Accessibility contract

- **AR1 — The meaning goes in the chart's own description.** The range exposes
  no values to assistive technology and adds no column to the hidden data
  table. Its documentation and examples state what the range marks and which x
  values it covers in the chart's `subtitle`, which the chart links to the
  chart image through `aria-describedby` as its description, or in visible text
  beside the chart. The label badge drawn inside the chart image is not that
  description.

## Design relationships

| Anatomy or state | Design requirement                                            | Representation authority | Module contract |
| ---------------- | ------------------------------------------------------------- | ------------------------ | --------------- |
| range fill       | the fill leaves the marks under it readable in light and dark | unsettled                | FR4             |
| range edges      | the edges meet non-text contrast against the plot             | unsettled                | FR4             |
| label badge      | label text meets text contrast in light and dark              | unsettled                | FR3, FR7        |

A color that a story or a caller passes does not decide the default.

## Parent and system relationships

- `component:Chart` owns the x scale and its padding, the clip rectangle, the
  automatic domains, the surfaces that skip utility marks and the render pass.
- `spec:AST-115` FR2 gives utility marks no value format.

## Verification map

Tests named below are in `referenceLine.test.tsx` unless the row names another file. Expected pixels come from literal scales worked out by hand: five categories over a 520px plot (step 100, band 80, first band at 20), a gapless axis (step 104), and a linear axis pinned to [0, 10] (52px per unit).

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                           | Representative states                                                                                                                                                                                   | Mutation or failure expectation                                                                                                                                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | "rejects a reference on both axes and x2 without x" (compiler `@ts-expect-error` assertions); "draws the horizontal reference when a caller bypasses the type"; "ignores a y2 without y when a caller bypasses the type"                                                                                                                                               | `x` with `y`; `x2` with `y2`; `x2` alone; `x` with `x2`; `y` with `y2`; untyped `x`, `x2` and `y`; untyped `x` and `y2`                                                                                 | accepting a rejected shape fails the type check (an unused directive); an `x` that wins over `y`, or a `y2` that changes the vertical branch, fails                                                                                             |
| FR2      | "draws nothing for an unknown category or a number"; "places the category string and not the number"; "draws nothing for a string or a non-finite x"                                                                                                                                                                                                                   | a number on a categorical axis; an unknown category; numeric-string categories with a number and with the string; a numeric string, a category, `NaN` and `Infinity` on a linear axis                   | any of them that draws, or a coerced number that finds a numeric-string category, fails                                                                                                                                                         |
| FR3      | "draws a single category x at the center of its band"; "centers the badge on a single category line"; `marks.test.tsx` "draws a vertical dashed line at a numeric x on a linear scale"                                                                                                                                                                                 | a category `x` with and without a label; a numeric `x`                                                                                                                                                  | a category line off the band center, or a changed numeric line, fails                                                                                                                                                                           |
| FR4      | "covers whole categories from the first step start to the last step end"; "gives the same range when x2 comes before x"; "covers one whole category when x and x2 name it"; "uses the band as the step on an axis with no gap between bands"; "fills from the smaller scale position to the larger one"; "draws one line for equal numeric ends"; real-browser capture | three categories; reversed categories; one category twice; a gapless axis; a numeric range in both orders; equal numbers                                                                                | band edges instead of the step, no order normalisation, or a zero-width fill for equal numbers, fails                                                                                                                                           |
| FR5      | "clips the fill to the plot and draws no edge for an end outside it"; "draws nothing, and no label, for a range entirely outside the plot"; "draws nothing for a range that only touches the plot edge"                                                                                                                                                                | one end left of the domain; both ends right of it; a range ending on the left border; a range starting on the right border                                                                              | a fill past the plot, an edge synthesized at the plot border, or a fill, edge or badge for a range with no positive width inside the plot, fails                                                                                                |
| FR6      | "ignores an x2 that names no category and draws the line at x"; "ignores a non-finite x2 and draws the line at x"; "warns in development when a supplied x2 has no position"; "does not warn for an absent x2 or for two valid ends"; "treats a null x2 as absent and does not warn for an invalid x"                                                                  | an unknown category, a number on a categorical axis, `NaN` and a string on a linear axis as `x2`; absent and untyped `null` `x2`; an invalid `x` with an invalid `x2`; two valid ends; equal numbers    | a dropped fallback line, a missing warning, or a warning for an absent or `null` `x2` or for an invalid `x`, fails                                                                                                                              |
| FR7      | "centers the badge on the range at the top of the plot by default"; "puts the badge at the bottom of the plot for start"; "centers the badge on the part of the range inside the plot"; the five "x range badge fit" tests                                                                                                                                             | top and bottom; a range cut by the plot edge; a 48.5px plot (draws) and a 48px plot (no badge) for a 44.5px badge; a 14px plot (draws, top 0) and a 13px plot (no badge); the bottom right corner clamp | a badge not centered on the visible part, a badge in a plot too small for it, or a strict fit bound, fails                                                                                                                                      |
| FR8      | "resolves no points and is a utility mark"; "leaves the x domain, the legend and the data table unchanged"                                                                                                                                                                                                                                                             | a range past the data's x extent; derived legend; table headers; the line path                                                                                                                          | a range that widens the axis or adds a legend item or table column fails. Tooltip rows and pointer points are covered by the empty `resolve` result and the utility classification that `component:Chart` reads, not by a rendered pointer test |
| FR9      | `marks.test.tsx` type assertion                                                                                                                                                                                                                                                                                                                                        | `ReferenceLineOptions`                                                                                                                                                                                  | adding `formatValue` fails the type check                                                                                                                                                                                                       |
| AR1      | "keeps the subtitle as the chart image description"; story documentation                                                                                                                                                                                                                                                                                               | a chart with a subtitle and a labelled x range; the Annotations x-range story                                                                                                                           | a chart image whose `aria-describedby` does not resolve to the subtitle fails                                                                                                                                                                   |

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

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the x scale,
the render pass, current audit results or implementation steps. It links to
their canonical owners.
