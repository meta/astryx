---
schema_version: 3
template_version: 4
kind: module
id: module:ChartTooltip/hoverTint
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas, cixzhang]
review_triggers: [theming, behavior]
verified_by: [packages/charts/src/ChartTooltip.test.tsx]
parent_component: component:ChartTooltip
references:
  [
    module:Chart/barShape,
    module:ChartTooltip/cellMode,
    architecture:theme-tokens,
  ]
---

# hoverTint module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/charts/src/ChartTooltip.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                         |
| Behavior                | The bar band highlight and the hovered heatmap cell paint the same tint: `--color-tint-hover` at 6% opacity. The band keeps its width, height, extensions and clipping; its four corners follow the theme's inner radius (`module:Chart/barShape` FR2). |
| End-user impact         | A hovered bar column and a hovered heatmap cell read as the same state, and the tint follows the theme.                                                                                                                                                 |
| Builder impact          | None. A theme that sets `--color-tint-hover` changes both.                                                                                                                                                                                              |
| Compatibility/readiness | In Neutral, the band's tint color does not change; its corners go from 4 px to the theme's inner radius (6 px in Neutral). In a theme whose chart text color is not black or white, the band follows `--color-tint-hover` instead of the text color.    |
| Review checks           | Reject a band or cell tint in another color, at another opacity, or from `currentColor`; a change to the band's bounds; band corners other than FR1's radius.                                                                                           |
| Governing rules         | `component:ChartTooltip` FR4 (which indicator shows); `module:ChartTooltip/cellMode` FR4 (where the cell tint goes).                                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

A hover indicator marks where the reader points. Bars and heatmap cells share
one indicator color so the state reads the same across chart types and
themes. This module owns the indicator's paint; which indicator shows and where
belongs to the parent and the mode records.

## Compatibility and migration

- Released default preserved: yes for the band's bounds and, in Neutral, its tint color; no for its corners, which follow the theme, and for its color source in other themes.
- Compatibility class: a changed default on the canary charts package.
- Migration decision: none needed.

## Ownership boundary

**Owns**

- The fill and opacity of the bar band highlight and of the cell tint, and the
  band's bounds and corners (FR1, FR2).

**Does not own / non-goals**

- Which indicator a chart shows — owned by `component:ChartTooltip` FR4 and
  `module:ChartTooltip/cellMode` FR3, FR4 and FR8.
- The cell tint's box — owned by `module:ChartTooltip/cellMode` FR4.

## Public API and concepts

| Concept    | Closed values or states | Meaning                            | Default | Owner                           | Stability    |
| ---------- | ----------------------- | ---------------------------------- | ------- | ------------------------------- | ------------ |
| hover tint | —                       | `--color-tint-hover` at 6% opacity | —       | `module:ChartTooltip/hoverTint` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Basis        | Review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------ |
| FR1 | The bar band highlight MUST paint the hover tint, with the corner radius of `module:Chart/barShape` FR2 (the theme's `--radius-inner`, capped at half the band's rendered width and height, rounded down to a whole CSS pixel) on all four corners, each a circular arc of that radius, over the hovered band plus up to 8 px on each side, clipped to the plot width, and over the plot height plus up to 8 px above it, limited by the top margin. The first frame that shows the band already uses that radius. | DEC-1, DEC-2 | settled      |
| FR2 | The hovered heatmap cell's tint MUST paint the hover tint.                                                                                                                                                                                                                                                                                                                                                                                                                                                         | DEC-1        | settled      |

## Accessibility contract

- **AR1 — The tint is not the only cue.** The card carries the hovered
  column's or cell's values as text.

## Design relationships

| Anatomy or state | Design requirement                                     | Representation authority    | Module contract |
| ---------------- | ------------------------------------------------------ | --------------------------- | --------------- |
| hover indicator  | one translucent tint for bar columns and heatmap cells | `--color-tint-hover`; DEC-1 | FR1, FR2        |

## Parent and system relationships

- `component:ChartTooltip` FR4 decides when the band shows;
  `module:ChartTooltip/cellMode` FR4 decides when and where the cell tint shows.

## Verification map

| Contract | Verification                                        | Representative states                                                                                                    | Mutation or failure expectation                                                                   |
| -------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| FR1      | render tests; real-Chromium capture, light and dark | a band in the middle; a band at each plot edge; a small top margin; Core's base theme and Neutral; a theme with radius 0 | another fill or opacity, `currentColor`, changed bounds, or corners other than FR1's radius fails |
| FR2      | render tests                                        | a filled cell; a missing cell                                                                                            | another fill or opacity fails                                                                     |

## Decision log

### DEC-1 — Bars and heatmaps share the hover tint

**Reference:** `module:ChartTooltip/hoverTint/DEC-1`
**Decider:** `marie-lucas`, `2026-12-21`

Bars and heatmap cells mark hover with `--color-tint-hover` at 6% opacity,
through the token instead of the text color.

Rejected: a separate stronger tint for heatmap cells, because the two chart types would then mark the same state differently.

### DEC-2 — The band takes the theme's inner radius

**Reference:** `module:ChartTooltip/hoverTint/DEC-2`
**Decider:** `marie-lucas`, `2026-12-22`

The band uses the same corner radius as the bars (`module:Chart/barShape`
DEC-1), so the two shapes follow the theme together.

Rejected: a fixed 4 px, because it ignores the theme's radius scale.

## Open questions

None.

## Content boundary

This record does not duplicate which indicator shows or where.
