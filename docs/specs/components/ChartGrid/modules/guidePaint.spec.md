---
schema_version: 3
template_version: 4
kind: module
id: module:ChartGrid/guidePaint
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas]
review_triggers: [theming, accessibility]
verified_by:
  [
    packages/charts/src/ChartGrid.test.tsx,
    packages/charts/src/ChartAxis.test.tsx,
  ]
parent_component: component:ChartGrid
references: [module:ChartAxis/labelFit, architecture:theme-tokens]
---

# guidePaint module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/ChartGrid.tsx",
    "packages/charts/src/ChartAxis.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                                                                                                                                     |
| Behavior                | Grid lines paint a `--border-width` stroke in `--color-border` with its alpha. The axis line and the zero line it draws paint a `--border-width` stroke in `--color-border-emphasized`. Tick marks keep their 1px `--color-text-primary` stroke (OQ1). Tick labels paint `--color-text-secondary` in the supporting text style.                                     |
| End-user impact         | The data is the strongest ink on the chart. Grid lines recede behind the marks, and the axis stays a little stronger than the grid, so the baseline still reads as the baseline.                                                                                                                                                                                    |
| Builder impact          | None. A theme that sets `--color-border` or `--color-border-emphasized` changes the guides.                                                                                                                                                                                                                                                                         |
| Compatibility/readiness | A changed default on the canary charts package: the grid is lighter and the axis line changes from the primary text color to the emphasized border color. Tick marks and tick labels do not change. FR1 gap: grid lines paint a fixed 1px `--color-border-emphasized` stroke. FR2 gap: the axis line and zero line paint a fixed 1px `--color-text-primary` stroke. |
| Review checks           | Reject a grid line in `--color-border-emphasized` or an opaque copy of `--color-border`; an axis line or zero line in a text color; a raw color; a width other than `--border-width`.                                                                                                                                                                               |
| Governing rules         | `component:ChartGrid` and `component:ChartAxis` (which lines draw and where); `module:ChartAxis/labelFit` (tick label fit).                                                                                                                                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

Grid lines and axes help a reader estimate values; they are not the content.
This module sets their paint so the marks carry the most contrast, the axis
stays distinct from the grid, and both follow the theme. Which lines draw,
where they sit and how labels fit belong to the parent components.

## Compatibility and migration

- Released default preserved: no for grid lines (`--color-border-emphasized`
  to `--color-border`) and the axis and zero line (`--color-text-primary` to
  `--color-border-emphasized`). Grid, axis and zero line widths move from a
  fixed 1px to `--border-width`: 1px in Core, so a theme that sets the token
  now changes them. Yes for tick marks (1px, primary text) and tick labels.
- Compatibility class: a changed default on the canary charts package.
- Migration decision: none needed (DEC-1).

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The stroke color and width of ChartGrid's lines (FR1).
- The stroke color and width of ChartAxis's line, the zero line that line
  draws, and its tick marks (FR2).
- The color and text style of ChartAxis's tick labels (FR3).

**Does not own / non-goals**

- Aggregate module protocol and which grid lines draw — owned by
  `component:ChartGrid`.
- Where an axis draws, its ticks and its label fitting — owned by
  `component:ChartAxis` and `module:ChartAxis/labelFit`.
- Axis titles — owned by `module:Chart/axisTitle`.
- Reference lines — owned by `module:Chart/referenceLine`.

## Public API and concepts

| Concept     | Closed values or states | Meaning                                        | Default | Owner                         | Stability    |
| ----------- | ----------------------- | ---------------------------------------------- | ------- | ----------------------------- | ------------ |
| guide paint | —                       | the stroke of grid lines, axis lines and ticks | —       | `module:ChartGrid/guidePaint` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                             | Basis                   | Review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ------------ |
| FR1 | Every ChartGrid line MUST paint a `--border-width` stroke in `--color-border`, with the token's own alpha, horizontal and vertical lines alike.                                                                       | DEC-1                   | settled      |
| FR2 | ChartAxis's axis line and the zero line it draws when the y range crosses zero MUST paint a `--border-width` stroke in `--color-border-emphasized`. Its tick marks keep a 1px stroke in `--color-text-primary` (OQ1). | DEC-1                   | settled      |
| FR3 | ChartAxis's tick labels MUST paint `--color-text-secondary` in the supporting text style (`--text-supporting-size`, `--text-supporting-weight`, `--text-supporting-leading`).                                         | current behavior; DEC-2 | settled      |

### Performance and resources

- **PR1 — Static paint.** FR1–FR3 add no element, listener or measurement.

## Accessibility contract

- **AR1 — Tick labels meet text contrast.** In Core's defaults and in
  Neutral, tick labels meet 4.5:1 against the page and the card background in
  light and dark mode.

## Design relationships

| Anatomy or state   | Design requirement                            | Representation authority | Module contract |
| ------------------ | --------------------------------------------- | ------------------------ | --------------- |
| grid line          | recedes behind the marks                      | DEC-1                    | FR1             |
| axis and zero line | stronger than the grid, weaker than the marks | DEC-1                    | FR2             |
| tick label         | secondary text at the supporting size         | DEC-2                    | FR3, AR1        |

## Parent and system relationships

- `component:ChartGrid` decides which grid lines draw; `component:ChartAxis`
  decides which axis lines, ticks and labels draw. This record paints them.
- The same tokens style the grid and axis in the visualization guides, so a
  third-party chart and an Astryx chart draw the same guides.

## Verification map

| Contract | Verification                                                         | Representative states                                                          | Mutation or failure expectation                                                                                                                       |
| -------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `ChartGrid.test.tsx` class assertion; real-Chromium computed stroke  | horizontal and vertical lines; Core's defaults and Neutral, light and dark     | `--color-border-emphasized`, an opaque color, or another width fails                                                                                  |
| FR2      | `ChartAxis.test.tsx` class assertions; real-Chromium computed stroke | a bottom axis with and without ticks; a y range that crosses zero; a left axis | an axis or zero line in a text color, a raw color or another width fails; a tick mark in another color or width than 1px `--color-text-primary` fails |
| FR3      | real-Chromium computed fill and font size                            | bottom and left axes                                                           | another color or size fails                                                                                                                           |
| AR1      | real-Chromium contrast of tick labels                                | Core's defaults and Neutral, light and dark, on the page and on a card         | a ratio under 4.5:1 fails                                                                                                                             |

## Decision log

### DEC-1 — The grid recedes; the axis is a little stronger

**Reference:** `module:ChartGrid/guidePaint/DEC-1`
**Decider:** `marie-lucas`, `2026-12-22`

Grid lines use the translucent border token, so they recede behind the
marks. The axis line and the zero line use the emphasized border token, so
they stay distinct from the grid without being the strongest line on the
chart. These are the grid and axis tokens of the visualization guides.

Rejected: an axis line in `--color-text-primary`, because the baseline becomes the strongest ink on the chart.

### DEC-2 — Tick labels use the supporting text size

**Reference:** `module:ChartGrid/guidePaint/DEC-2`
**Decider:** `marie-lucas`, `2026-12-22`

Tick labels are glanced at, and a smaller size fits more labels before the
axis thins or turns them. They use the supporting text style in the secondary
text color.

Rejected: body-size tick labels, because a narrow chart thins or turns its labels sooner.

## Open questions

- **OQ1 — Do tick marks follow the axis line's token?** (`human-design`)
  The visualization guides style the axis line and zero line and say nothing
  about tick marks, which ChartAxis draws only with `showTicks`.
  - (a) Tick marks paint `--color-border-emphasized`, as the axis line does.
  - (b) Tick marks keep `--color-text-primary`.

## Content boundary

This record does not duplicate which lines draw, axis placement, tick
generation or label fitting. It links to their canonical owners.
