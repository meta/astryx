---
schema_version: 3
template_version: 4
kind: module
id: module:ChartLegend/itemLayout
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas]
review_triggers: [theming, layout]
verified_by:
  [
    packages/charts/src/ChartLegend.test.tsx,
    packages/charts/src/ChartSwatch.test.tsx,
  ]
parent_component: component:ChartLegend
references: [module:ChartTooltip/cardStyle, architecture:theme-tokens]
---

# itemLayout module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/ChartLegend.tsx",
    "packages/charts/src/ChartSwatch.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Behavior                | Legend labels are 12px secondary text. A key sits `--spacing-1` from its label, and legend items sit `--spacing-3` apart. A filled key is an 8 × 8 px square with `--radius-data-key` corners, in the legend and in tooltip rows.                                                                                                                                                                                                                                                                                                                                                            |
| End-user impact         | Each key sits closer to its own label than to the next item, so a reader pairs labels with their series at a glance. The key stays a rounded square in every theme.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Builder impact          | None. A theme that sets `--spacing-1` or `--spacing-3` through Core's `tokens` changes the legend.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Compatibility/readiness | A changed default on the canary charts package: the key-to-label gap goes from `--spacing-2` to `--spacing-1` and the gap between items from `--spacing-4` to `--spacing-3`. The key keeps its 2px corner. FR2 gap: the key sits `--spacing-2` from its label. FR3 gap: items sit `--spacing-4` apart in a row and between wrapped rows, and `--spacing-2` apart in a start or end legend's column. FR4 gap: the filled key paints a fixed 2px corner and does not read `--radius-data-key`, and Core's radius defaults have no `--radius-data-key` (`architecture:theme-tokens` INV15 gap). |
| Review checks           | Reject a key-to-label gap that equals or exceeds the gap between items; a raw pixel gap; labels that start at different offsets in one legend; a filled key whose corner comes from a scaled radius token or a literal without the token; a label in another size or color.                                                                                                                                                                                                                                                                                                                  |
| Governing rules         | `component:ChartLegend` (items, order, position); `architecture:theme-tokens` INV15 (`--radius-data-key`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

A legend names each series with a key beside a label. The key must read as
part of its own label and apart from the next item, and its shape must match
the mark it names in every theme. This module owns the legend item's text
style, its spacing and the filled key's shape. Which items show, their order
and where the legend sits belong to the parent.

## Compatibility and migration

- Released default preserved: no for the key-to-label gap (`--spacing-2` to
  `--spacing-1`) and the gap between items (`--spacing-4` to `--spacing-3` in
  a row and between wrapped rows, `--spacing-2` to `--spacing-3` in a start
  or end legend's column); yes for the label style, the key sizes and the
  filled key's 2px corner.
- Compatibility class: a changed default on the canary charts package.
- Migration decision: none needed (DEC-1).

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The legend label's text style and color (FR1).
- The gap between a key and its label (FR2) and between legend items (FR3).
- The filled key's size and corner radius, wherever ChartSwatch draws it
  (FR4).

**Does not own / non-goals**

- Aggregate module protocol, which items a legend shows, their order, its
  position and its alignment — owned by `component:ChartLegend`.
- The space between the legend and the plot — owned by `component:Chart`.
- Which key variant a series gets — owned by `component:ChartSwatch`.
- The tooltip card's rows around the key — owned by
  `module:ChartTooltip/cardStyle`.

## Public API and concepts

| Concept     | Closed values or states | Meaning                                                      | Default | Owner                           | Stability    |
| ----------- | ----------------------- | ------------------------------------------------------------ | ------- | ------------------------------- | ------------ |
| item layout | —                       | the legend label style and the gaps inside and between items | —       | `module:ChartLegend/itemLayout` | experimental |
| filled key  | —                       | the 8 × 8 px square that names a bar series                  | —       | `module:ChartLegend/itemLayout` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                             | Basis                                    | Review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------ |
| FR1 | Each legend label MUST use the supporting text style (`--text-supporting-size`, `--text-supporting-weight`, `--text-supporting-leading`) in `--color-text-secondary`.                                                                                                                                                                                                                 | DEC-1                                    | settled      |
| FR2 | Each legend item MUST put `--spacing-1` between its key and its label, measured from the key's box. Both key variants share a 10px-wide box, so labels in one legend start at the same offset; a filled key's 8px square is centered in that box, so its painted edge sits 1px farther from the label.                                                                                | DEC-1; DEC-3                             | settled      |
| FR3 | Legend items MUST sit `--spacing-3` apart: between items in a row, between wrapped rows, and between items in a start or end legend's column.                                                                                                                                                                                                                                         | DEC-1                                    | settled      |
| FR4 | A filled key MUST draw an 8 × 8 px square whose corner radius is `--radius-data-key`, the data key radius `architecture:theme-tokens` INV15 owns. Where the token is not defined, the key reads a 2px fallback, the token's Core value, so it stays a rounded square. The same key draws in the legend and in tooltip rows. A line key draws a 10 × 3 px bar with fully rounded ends. | `architecture:theme-tokens` INV15; DEC-2 | settled      |

FR4 gap: the filled key paints a fixed 2px corner and does not read
`--radius-data-key`, and Core's radius defaults have no `--radius-data-key`
(`architecture:theme-tokens` INV15 gap).

### Performance and resources

- **PR1 — Static paint.** FR1–FR4 add no element, listener or measurement.

## Accessibility contract

- **AR1 — Legend labels meet text contrast.** In Core's defaults and in
  Neutral, legend labels meet 4.5:1 against the page and the card background
  in light and dark mode.
- **AR2 — The key is not the only name.** Each item's label names its series
  as text; the key's color and shape are an added cue.

## Design relationships

| Anatomy or state | Design requirement                                       | Representation authority                 | Module contract |
| ---------------- | -------------------------------------------------------- | ---------------------------------------- | --------------- |
| key and label    | the key is closer to its own label than to the next item | DEC-1                                    | FR2, FR3        |
| filled key       | a rounded square in every theme, never a circle          | `architecture:theme-tokens` INV15; DEC-2 | FR4             |

## Parent and system relationships

- `component:ChartLegend` decides which items show and where the legend sits;
  this record lays out each item.
- `component:ChartSwatch` picks the key variant for a series type; this record
  sets the filled key's size and corner.
- The same spacing and key shape appear in the visualization guides, so a
  third-party legend and an Astryx legend match.

## Verification map

| Contract | Verification                                                          | Representative states                                                           | Mutation or failure expectation                                              |
| -------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| FR1      | real-Chromium computed font size and color                            | bottom and end legends; Core's defaults and Neutral, light and dark             | another size or color fails                                                  |
| FR2      | real-Chromium measured gap between the key's box and the label        | a bar key and a line key in one legend                                          | an 8px gap, or labels that start at different offsets, fails                 |
| FR3      | real-Chromium measured gaps                                           | a row; a row that wraps on a phone; an end legend                               | a 16px or 8px gap fails                                                      |
| FR4      | `ChartSwatch.test.tsx` style assertion; real-Chromium computed radius | no token defined (2px); a theme that defines the token; legend and tooltip keys | a literal radius without the token, a scaled radius token, or a circle fails |

## Decision log

### DEC-1 — A key sits close to its label; items sit farther apart

**Reference:** `module:ChartLegend/itemLayout/DEC-1`
**Decider:** `marie-lucas`, `2026-12-22`

The key-to-label gap is the smallest spacing step and the gap between items
is three steps, so each key reads as part of its own label. The gap is a stack gap from the key's box, so labels line up across bar and
line keys. Legend labels use
the supporting text size, as tick labels do.

The Decider's words: "label 12px, key-to-label gap --spacing-1 (4px), between
items --spacing-3 (12px), border radius 2px."

Rejected: an 8px key gap with 16px between items, because the key sits as far from its label as half the gap to the next item.

### DEC-2 — A filled key takes the data key radius

**Reference:** `module:ChartLegend/itemLayout/DEC-2`
**Decider:** `marie-lucas`, `2026-12-22`

The filled key reads `--radius-data-key`, the fixed corner radius for data
keys, so it stays a rounded square at every theme radius multiplier. Where
the token is not defined, the 2px fallback is the token's Core value.

Rejected: `--radius-inner`, because at 4px it turns the 8px key into a circle.

### DEC-3 — The key gap is measured from the key's box

**Reference:** `module:ChartLegend/itemLayout/DEC-3`
**Decider:** `marie-lucas`, `2026-12-23`

The `--spacing-1` gap runs from the key's 10px box, which bar and line keys
share, so labels in one legend start at the same offset. A filled key's 8px
square then sits 5px from its label.

## Open questions

None.

## Content boundary

This record does not duplicate which items a legend shows, their order, its
position or the space around the legend. It links to their canonical owners.
