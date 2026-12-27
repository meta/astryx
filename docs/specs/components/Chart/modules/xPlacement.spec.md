---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/xPlacement
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/charts/src/utils.test.ts,
    packages/charts/src/marks/xPlacement.test.tsx,
    packages/charts/src/Chart.test.tsx,
  ]
parent_component: component:Chart
references: [module:ChartTooltip/pointMode, module:Chart/referenceLine]
---

# X placement module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/utils.ts",
    "packages/charts/src/marks/dot.tsx",
    "packages/charts/src/marks/linePath.ts",
    "packages/charts/src/marks/area.tsx",
    "packages/charts/src/marks/band.tsx",
    "packages/charts/src/marks/errorBar.tsx",
    "packages/charts/src/marks/candlestick.tsx",
    "packages/charts/src/marks/dotGL.tsx",
    "packages/charts/src/marks/dotGLInteractive.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No new signature or option. The exported `xPixel` returns NaN for a missing x on a continuous scale; on a band scale it is unchanged.                                                                                                                                                                                                                                                                                                       |
| Behavior                | On a continuous x scale, a built-in point mark gives a row no position when its x is missing (null, undefined, a boolean or a blank string) or converts to no finite number; every other x converts with JavaScript `Number`. Time axes also require an instant in the Date range and a domain. A row with no position is not drawn: a line, an area or a band breaks there, and a trend line joins across it. A band x scale is unchanged. |
| End-user impact         | People reading a chart with a numeric x axis see no point for a row without an x, and no line that runs back to the axis's 0 or 1. A row without an x opens no tooltip card of its own.                                                                                                                                                                                                                                                     |
| Builder impact          | None for data with an x on every row. A caller whose data has a missing x sees those rows unplotted. A caller who calls the exported `xPixel` gets NaN for a missing x on a continuous scale.                                                                                                                                                                                                                                               |
| Compatibility/readiness | Behavior change (DEC-1); see Compatibility and migration.                                                                                                                                                                                                                                                                                                                                                                                   |
| Review checks           | Reject a built-in point mark that places a missing x on a continuous scale; a mark with its own missing-x rule; a change to the band branch, to the conversion of an x that converts to a finite number, to the rows the hidden data table lists, to the pointer event's shape, or to the y domain.                                                                                                                                         |
| Governing rules         | DEC-1; `module:ChartTooltip/pointMode` FR3 (the same missing-x set for the point pick).                                                                                                                                                                                                                                                                                                                                                     |

This table is a review projection; the body below is authoritative.

## Intent

Data rows sometimes have no x: a null, an empty cell read as a blank string,
or a flag value. Such a row states no place on a continuous axis. This record
gives every built-in point mark one rule for an x that has no position, so the
marks agree with each other and with the point pick.

This record contracts x placement on a continuous x scale only. Placement on a
band scale, the x domain and reference lines are outside it;
`module:Chart/timeScale` owns the time axis, and FR1 states which rows it
leaves unplaced there.
`component:Chart` is the aggregate owner of the chart and its marks; this
record contracts the x-placement slice on its own, apart from the rest of that
record.

## Compatibility and migration

- Released default preserved: `no` for a chart on a continuous x scale whose
  data has a row with a missing x. Such a row draws nothing, a line, an area
  or a band breaks there, a trend line joins across it, and the row opens no
  tooltip card of its own. Earlier releases drew it at x = 0 or x = 1: the SVG
  marks for a null, `false`, blank or `true` x, and the WebGL dot marks for a
  `false`, blank or `true` x. An undefined x on the SVG marks, and a null
  or undefined x on the WebGL dot marks, already had no position.
- The WebGL dot marks convert x with `Number`, as the SVG marks do, so a
  `BigInt` x places at its numeric value; earlier releases threw on it there.
- Every other x that converts to a finite number, such as a finite number, a
  `Date` or a numeric string, places at that value on ordinary linear axes.
  Time axes apply the additional validity rule in FR1. A band x scale is unchanged. An x whose conversion throws is outside this record.
- Compatibility class: a runtime behavior change (DEC-1); no new signature or
  option.
- Migration decision: DEC-1. A caller who wants such a row drawn gives it an
  x.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Which raw x values a built-in point mark places on a continuous x scale, and
  what the mark does for an x that has no position (FR1).
- What the exported `xPixel` returns for those values on a continuous scale.

**Does not own / non-goals**

- Placement on a band x scale, including a missing x there — owned by
  `component:Chart`; uncontracted here.
- Which x values make the scale continuous, and the x domain — owned by
  `component:Chart`.
- A date scale — owned by `module:Chart/timeScale`, which places x with this
  record's conversion. Placing only numbers — uncontracted; this record keeps
  the `Number` conversion of every x that is not missing.
- Reference line placement — owned by `module:Chart/referenceLine` FR2.
- Point-pick eligibility — owned by `module:ChartTooltip/pointMode` FR3, which
  treats the same x values as missing.
- How a mark draws a row with no point after placement, such as a trend line
  that joins across it — owned by each mark's record
  (`module:Chart/trendLine` FR1 and FR2).

## Public API and concepts

| Concept   | Closed values or states                                               | Meaning                                                                                                     | Default | Owner                     | Stability    |
| --------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------- | ------------------------- | ------------ |
| missing x | null, undefined, a boolean, a blank string (empty or only whitespace) | a raw x that has no position on a continuous x scale                                                        | —       | `module:Chart/xPlacement` | experimental |
| `xPixel`  | a pixel, or NaN                                                       | the exported helper that places a datum's x; on a continuous scale it returns NaN for an x with no position | —       | `module:Chart/xPlacement` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Basis                                      | Review state |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------ |
| FR1 | On a continuous x scale, each built-in point mark (`dot`, `line`, `area`, `band`, `errorBar`, `candlestick`, `dotGL` and `dotGLInteractive`) and `trendLine`, which projects rows as `line` does, MUST give a row no position when its raw x is missing (null, undefined, a boolean or a blank string, which is empty or only whitespace) or converts to a number that is not finite. On an opted-in time axis, this conversion also applies to bars. An x outside the Date range, or an x on a time axis without a domain (`module:Chart/timeScale` FR2–FR3), has no position: `xPixel` returns NaN, the same missing-x mark rules apply and there is no pick. Time-scale identity survives supported package copies without widening `ChartScale`; ordinary external scales keep their behavior. Every other x converts with JavaScript `Number` and places at the resulting value; a finite number, a `Date`, a non-blank numeric string and a `BigInt` are examples. The missing check reads the raw value itself, so a boxed value or an array is not missing and converts with `Number`: `new Boolean(true)` places at 1, `[4]` at 4 and `[]` at 0. An x whose conversion throws, such as a `Symbol` or an object whose `valueOf` throws, is outside this guarantee. For a missing or non-finitely converting x, the mark draws nothing; a `line`, an `area` or a `band` breaks there, and a `trendLine` joins across it. The row gives the pointer no nearest point, so it opens no tooltip card of its own; a nearby row with a position keeps its card. The exported `xPixel` returns NaN for such an x. A band x scale is unchanged. The hidden data table still lists the row. The pointer event keeps its shape: the cursor position, whether a button is pressed and, for the nearest point, its pixel positions, data index and series key; a row with no position is never that point. The row's y counts toward the automatic y domain as before. | DEC-1; `module:ChartTooltip/pointMode` FR3 | settled      |

## Accessibility contract

- **AR1 — No plotted point.** A row with a missing x has no plotted point. Its
  values remain in the chart's existing data alternative, the hidden data
  table, when the chart renders one.

## Design relationships

| Anatomy or state         | Design requirement                               | Representation authority | Module contract |
| ------------------------ | ------------------------------------------------ | ------------------------ | --------------- |
| line, area or band break | no design rule; the mark leaves a gap at the row | unsettled                | FR1             |

## Parent and system relationships

- `component:Chart` owns the x scale, its domain, the render pass and the
  pointer's nearest-point search; this record owns only which rows a built-in
  point mark places on a continuous x scale.
- `module:ChartTooltip/pointMode` FR3 treats the same x values as missing for
  the point pick, so a dot that is not painted is not picked either.
- `module:Chart/trendLine` FR1 and FR2: a trend line projects rows as `line`
  does and joins across a row that gives no point.

## Verification map

| Contract | Verification                                                                | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Mutation or failure expectation                                                                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `utils.test.ts`; `xPlacement.test.tsx`; real-browser capture                | every missing value (null, undefined, `true`, `false`, `''`, `' '`, a non-breaking space) in the helper tests; one missing value on each built-in point mark; finite numbers, a `Date`, numeric strings and a `BigInt` on the WebGL dot marks and the helper; a band x scale with a null x; a line, an area and a trend line through a row with no x; the pointer near a row with no x; a time bar and `xPixel` outside the Date range, without a domain and across package copies | a mark that places a missing x at 0 or 1, a line or an area that joins across it, a trend line that runs back to it, a band scale that changes, a numeric string or `Date` that loses its place, or a card for a row with no x, fails |
| AR1      | `Chart.test.tsx` "shows the catalog phrase for empty cells and row headers" | a data row whose x is null, listed in the hidden data table; the table reads data rows, not placed points                                                                                                                                                                                                                                                                                                                                                                          | a table that drops the row fails                                                                                                                                                                                                      |

## Decision log

### DEC-1 — A missing x has no position on a continuous x scale

**Reference:** `module:Chart/xPlacement/DEC-1`
**Decider:** `marie-lucas`, `2026-12-10`

A row without an x states no place on a continuous axis. A point at 0 or 1
shows a value the data does not have, and a line that runs back to it reads as
data. So every built-in point mark leaves such a row unplaced, a line or an
area breaks there, and the set of missing values matches the
point pick's. Every other x converts with `Number`, so `Date` values and
numeric strings keep their place on an ordinary linear scale, and a band scale is unchanged. A caller whose data has such rows does
not see them plotted; that is intended.

Rejected: changing only the SVG marks, because the WebGL dot marks would still draw a missing x at 0 or 1.
Rejected: placing only numbers, because numeric-string and `Date` x values would stop plotting; that belongs with a date-scale decision.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the x scale or
its domain, the render pass, current audit results or implementation steps. It
links to their canonical owners.
