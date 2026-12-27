---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/yPlacement
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-11
owners: [marie-lucas]
review_triggers: [behavior, accessibility]
verified_by:
  [
    packages/charts/src/marks/yPlacement.test.tsx,
    packages/charts/src/marks/marks.test.tsx,
    packages/charts/src/Chart.test.tsx,
  ]
parent_component: component:Chart
references:
  [module:Chart/xPlacement, module:ChartTooltip/pointMode, spec:AST-115]
---

# Y placement module contract (dot-family marks)

This record contracts dot-family y placement only: `dot`, `dotGL` and
`dotGLInteractive`. It does not contract y placement for any other mark.

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/marks/dot.tsx",
    "packages/charts/src/marks/dotGL.tsx",
    "packages/charts/src/marks/dotGLInteractive.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No new signature or option.                                                                                                                                                                                                                                                                                                                                                        |
| Behavior                | Dot-family y placement: `dot`, `dotGL` and `dotGLInteractive` give a row a y position only when its raw y is a finite number. Every other y has no position, and the mark paints no dot for that row. The SVG and WebGL dot marks apply the same y rule. A y position is necessary for a painted dot, not sufficient: x placement, radius, geometry and the plot clip still apply. |
| End-user impact         | People reading a scatter see no dot for a row without a numeric y value, on the SVG and the WebGL dot marks alike. No WebGL dot appears at y = 0 for a value the data does not have.                                                                                                                                                                                               |
| Builder impact          | None for data with a finite number y on every row. A caller whose WebGL dot data has a non-number y sees those rows unplotted.                                                                                                                                                                                                                                                     |
| Compatibility/readiness | Behavior change for `dotGL` and `dotGLInteractive` (DEC-1); `dot` is unchanged. See Compatibility and migration.                                                                                                                                                                                                                                                                   |
| Review checks           | Reject a dot-family mark that places a y that is not a finite number, that converts y with `Number`, or that has its own missing-y rule; a change to x placement, to the y domain, to point-pick eligibility, to the rows the hidden data table lists, or to value text.                                                                                                           |
| Governing rules         | DEC-1; `module:Chart/xPlacement` FR1 (the x rule); `module:ChartTooltip/pointMode` FR3 owns point-pick eligibility, which also requires a finite number raw y.                                                                                                                                                                                                                     |

This table is a review projection; the body below is authoritative.

## Intent

A data row sometimes has no y value: a null, an absent key, an empty cell read
as a blank string, or a value that is not a number. Such a row states no
height. This record gives the dot-family marks one rule for a y that has no
position, so the SVG and WebGL dots agree with each other. The rule uses the
same y condition as point-pick eligibility.

This record contracts y placement for the dot-family marks only. Y placement
for other marks, stacking, the y domain and value text are outside it.
`component:Chart` is the aggregate owner of the chart and its marks; this
record contracts the dot-family y-placement slice on its own, apart from the
rest of that record.

## Compatibility and migration

- Released default preserved: `no` for a `dotGL` or `dotGLInteractive` chart
  whose data has a row with a y that is not a number. Such a row draws no dot.
  Earlier releases drew it at y = 0 for null, undefined, an absent key, a
  string, a boolean, a `BigInt`, a boxed number, a `Date` or an array. The dot
  was visible when 0 lies inside the y domain, for example with
  `yBaseline: 'zero'`, an explicit `yDomain` that contains 0, beside a `bar`
  or `area` series, or with data on both sides of 0. These are examples, not a
  complete list of when the dot showed. On a chart in x-group tooltip mode,
  `ChartTooltip` draws a hover ring only at a finite point, so the ring that
  sat at y = 0 for such a row is not drawn either; the row's tooltip value
  text does not change (`spec:AST-115`). A `NaN` or infinite y already drew no
  WebGL dot.
- `dot` is unchanged: it already drew no dot for such a row.
- A finite number y places at its value on every dot-family mark, as in
  earlier releases.
- Compatibility class: a runtime behavior change (DEC-1); no new signature or
  option.
- Migration decision: DEC-1. A caller who wants a dot at 0 gives the row a y
  of 0; a caller with numeric strings converts them to numbers.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Which raw y values a dot-family mark places on the y scale, and what the
  mark does for a y that has no position (FR1).

**Does not own / non-goals**

- Y placement for marks other than `dot`, `dotGL` and `dotGLInteractive`, and
  stacking — owned by `component:Chart`; uncontracted here.
- The y scale and its domain — owned by `component:Chart`.
- X placement — owned by `module:Chart/xPlacement` FR1.
- Point-pick eligibility — owned by `module:ChartTooltip/pointMode` FR3. This
  record adds no pick rule.
- Tooltip rows and tooltip and data-table value text, including which values
  are empty — owned by `spec:AST-115` (FR8, FR9). A `NaN`, an infinity or a
  string has no position here but stays a present value there.
- Whether the hidden data table renders, and its columns — owned by
  `component:Chart`.

## Public API and concepts

| Concept   | Closed values or states                                                                                                                                         | Meaning                                            | Default | Owner                     | Stability    |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------- | ------------------------- | ------------ |
| missing y | any raw y that is not a finite primitive number: null, undefined, an absent key, `NaN`, an infinity, a string, a boolean, a `BigInt`, a boxed number, an object | a raw y that has no position for a dot-family mark | —       | `module:Chart/yPlacement` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis | Review state |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------ |
| FR1 | For each dot-family mark (`dot`, `dotGL` and `dotGLInteractive`), a row MUST get a y position only when its raw y, the value at the series data key, is a primitive number that is finite. The mark reads the raw value with no conversion, so a numeric string, a `BigInt`, a boxed number and a `Date` have no position. Every other y has no position: null, undefined, an absent key, `NaN`, an infinity, a string, a boolean and any object are examples. For a row with no y position, the mark paints no dot. A y position is necessary for a painted dot, not sufficient: the row's x placement (`module:Chart/xPlacement` FR1), the mark's radius, its projected geometry and the plot clip still apply. A finite number y places at its value on the y scale. This rule does not change x placement, the y domain, point-pick eligibility (`module:ChartTooltip/pointMode` FR3), tooltip rows, value text (`spec:AST-115`) or the rows the hidden data table lists when the chart renders one. | DEC-1 | settled      |

## Accessibility contract

- **AR1 — No plotted point.** A row with no y position has no plotted point.
  When the chart renders its hidden data table, the row stays in it with its
  value text under `spec:AST-115`.

## Design relationships

| Anatomy or state    | Design requirement                                | Representation authority | Module contract |
| ------------------- | ------------------------------------------------- | ------------------------ | --------------- |
| row with no y value | no design rule; the mark leaves the row unplotted | unsettled                | FR1             |

## Parent and system relationships

- `component:Chart` owns the y scale, its domain and the render pass; this
  record owns only which rows a dot-family mark places on the y scale.
- `module:Chart/xPlacement` FR1 owns the x rule for the same marks. The two
  rules differ: x converts with `Number`, so a `Date` or a numeric string x
  places, while y reads only a finite number.
- `module:ChartTooltip/pointMode` FR3 owns point-pick eligibility. Its raw y
  condition is the same finite number test, so a row this record leaves
  unplaced is also not eligible there.

## Verification map

| Contract | Verification                                                                                          | Representative states                                                                                                                                                                                                                                                                                   | Mutation or failure expectation                                                                                                                                                                                                                |
| -------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `yPlacement.test.tsx`; `marks.test.tsx` "skips points whose value is missing" for `dot` with a null y | each missing y (null, undefined, an absent key, `NaN`, an infinity, `''`, `'5'`, `true`, `false`, a `BigInt`, a boxed number, a `Date`) on `dot`, `dotGL` and `dotGLInteractive`; a finite number y, 0 included, on each; a chart whose y domain contains 0; the x-group hover ring for a row with no y | a WebGL dot mark that paints a dot for a missing y or converts it with `Number`, an SVG and a WebGL dot mark that disagree on whether one y has a position, a finite number y that loses its place, or a hover ring for a row with no y, fails |
| AR1      | `Chart.test.tsx` "shows the catalog phrase for empty cells and row headers"                           | a data row whose y is null, in a chart that renders the hidden data table                                                                                                                                                                                                                               | a table that drops the row fails                                                                                                                                                                                                               |

## Decision log

### DEC-1 — A y that is not a finite number has no position on a dot-family mark

**Reference:** `module:Chart/yPlacement/DEC-1`
**Decider:** `marie-lucas`, `2026-12-11`

A row without a numeric y states no height. A dot at y = 0 shows a value the
data does not have, and it reads as data. The SVG dot, point-pick eligibility
and the automatic y domain read only a finite number y, so the WebGL dots take
the same rule and every dot-family mark agrees. A caller whose data has such
rows does not see them plotted; that is intended.

Rejected: converting y with `Number`, as x placement does, because the WebGL dots would then plot numeric strings that the SVG dot, the point pick and the y domain ignore.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the y scale or
its domain, the render pass, current audit results or implementation steps. It
links to their canonical owners.
