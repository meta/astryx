---
schema_version: 3
template_version: 4
kind: module
id: module:ChartTooltip/cardStyle
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas, cixzhang]
review_triggers: [theming, layout, accessibility]
verified_by: [packages/charts/src/ChartTooltip.test.tsx]
parent_component: component:ChartTooltip
references:
  [
    module:ChartLegend/itemLayout,
    module:ChartTooltip/stackSections,
    architecture:theme-tokens,
    architecture:component-theming-surface,
  ]
---

# cardStyle module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/charts/src/ChartTooltip.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Behavior                | The tooltip card paints `--color-background-surface` with a 1px `--color-border` edge, `--radius-container` corners and `--shadow-med`, and pads `--spacing-3` on every side. The default content puts `--spacing-2` between its title and rows. Values in labelled rows are 12px semibold secondary text. A grouped stack's sections sit `--spacing-3` apart and `--spacing-3` from rows outside the stack, under headings styled like labelled-row values. |
| End-user impact         | In dark mode the card stands off the page instead of taking the page's color. The card has even padding and more room between rows. The exact values keep the compact size people read today.                                                                                                                                                                                                                                                                |
| Builder impact          | None. A theme that sets the surface, border, radius, shadow or spacing tokens changes the card.                                                                                                                                                                                                                                                                                                                                                              |
| Compatibility/readiness | A changed default on the canary charts package: the card's fill in dark mode, its padding and its row gap. The card grows by 8px of block padding and 4px for each gap between its title and rows. A custom `render` keeps its own content inside the same card. FR2–FR3 gap: the default card has no grouped-stack sections, so it draws no section gap or heading (`module:ChartTooltip/stackSections` FR1–FR4 gap).                                       |
| Review checks           | Reject a card on `--color-background-popover`, a card without its `--color-border` edge, a raw color or pixel value where FR1–FR3 name a token, unequal card padding, and a value at another size, weight or color than FR3.                                                                                                                                                                                                                                 |
| Governing rules         | `component:ChartTooltip` (card host and placement); `module:ChartLegend/itemLayout` FR4 (the row keys); `module:ChartTooltip/stackSections` FR1, FR2 and FR4 (when and where sections and their headings appear).                                                                                                                                                                                                                                            |

This table is a review projection; the body below is authoritative.

## Intent

A tooltip card shows the exact values at the point a reader inspects. Its
surface must stand off the chart and the page in both modes, and its text
must stay compact so the card covers little of the plot. This module owns the
card's paint, its spacing and the type of its default content. Where the card
shows, how it is placed and when it opens belong to the parent and its other
modules.

## Compatibility and migration

- Released default preserved: no for the card fill (`--color-background-popover`
  to `--color-background-surface`, a visible change in dark mode), the block
  padding (`--spacing-2` to `--spacing-3`) and the gap between rows
  (`--spacing-1` to `--spacing-2`); yes for the edge, corners, shadow,
  inline padding and text styles.
- Compatibility class: a changed default on the canary charts package.
- Migration decision: none needed (DEC-1).

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The card's fill, edge, corners and shadow (FR1).
- The card's padding and the default content's gaps, the gap between a grouped
  stack's sections included (FR2).
- The type and color of the default content's title, series labels, values
  and section headings (FR3).

**Does not own / non-goals**

- Aggregate module protocol, the card host, when the card opens and where it
  sits — owned by `component:ChartTooltip`, `module:ChartTooltip/groupedPlacement`
  and `module:ChartTooltip/pointMode`.
- The hover band and point highlight — owned by `component:ChartTooltip`.
- The row keys' size and shape — owned by `module:ChartLegend/itemLayout` FR4.
- What a custom `render` draws inside the card — owned by the caller.
- Value text — owned by `spec:AST-115`.

## Public API and concepts

| Concept      | Closed values or states | Meaning                                                                             | Default | Owner                           | Stability    |
| ------------ | ----------------------- | ----------------------------------------------------------------------------------- | ------- | ------------------------------- | ------------ |
| card surface | —                       | the fill, edge, corners and shadow of every tooltip card                            | —       | `module:ChartTooltip/cardStyle` | experimental |
| row type     | —                       | the text styles of the default content's title, labels, values and section headings | —       | `module:ChartTooltip/cardStyle` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Basis        | Review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------ |
| FR1 | Every tooltip card MUST paint `--color-background-surface`, a 1px solid `--color-border` edge, `--radius-container` corners and the `--shadow-med` shadow, with or without a custom `render`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | DEC-1        | settled      |
| FR2 | Every tooltip card MUST pad `--spacing-3` on all four sides, with or without a custom `render`. The default content MUST put `--spacing-2` between its title and the first row or section heading below it and between rows, a section heading and the rows of its section included. Inside a row, the key, the series label and the value keep `--spacing-2` between them. Grouped-stack sections (`module:ChartTooltip/stackSections`) sit `--spacing-3` apart, also where one grouped stack's sections meet another's, and a row that belongs to no grouped stack, such as a line listed before or after the bars, sits `--spacing-3` from the section next to it.                                                                                                                             | DEC-1; DEC-3 | settled      |
| FR3 | The default content's title MUST use `--text-body-size`, `--text-body-leading` and `--font-weight-semibold` in `--color-text-primary`. Each series label MUST use the supporting text style (`--text-supporting-size`, `--text-supporting-weight`, `--text-supporting-leading`) in `--color-text-secondary`. Each value in a labelled row MUST use `--text-supporting-size` and `--text-supporting-leading` at `--font-weight-semibold` in `--color-text-secondary`. The lone value of a card with one unlabelled row uses the supporting text style at its regular weight in `--color-text-secondary`. A section heading of a grouped stack uses the labelled-row value style: `--text-supporting-size` and `--text-supporting-leading` at `--font-weight-semibold` in `--color-text-secondary`. | DEC-2; DEC-3 | settled      |

### Performance and resources

- **PR1 — Static paint.** FR1–FR3 add no element, listener, observer or per-pointer work; the
  card's measured size, which placement reads, changes only by the padding
  and gaps.

## Accessibility contract

- **AR1 — Card text meets text contrast.** In Core's defaults and in Neutral,
  the title, labels, values and section headings meet 4.5:1 on `--color-background-surface` in
  light and dark mode.
- **AR2 — The card is distinct from the page.** The `--color-border` edge and
  the shadow separate the card from what is under it in both modes, also
  where a theme's surface color equals the page color.

## Design relationships

| Anatomy or state | Design requirement                                       | Representation authority | Module contract |
| ---------------- | -------------------------------------------------------- | ------------------------ | --------------- |
| card             | the card stands off the chart and the page in both modes | DEC-1                    | FR1, AR2        |
| values           | exact values stay compact; secondary text meets 4.5:1    | DEC-2                    | FR3, AR1        |

## Parent and system relationships

- `component:ChartTooltip` owns the card host, its layer and its placement;
  this record styles the host and the default content only.
- The same tokens style the tooltip in the visualization guides, so a
  third-party chart's tooltip and an Astryx chart's tooltip match.

## Verification map

| Contract | Verification                                                     | Representative states                                                                                                                                                                                    | Mutation or failure expectation                                                                                                                                                                                                               |
| -------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `ChartTooltip.test.tsx` class assertions; real-Chromium capture  | Core's defaults and Neutral, light and dark; default content and a custom `render`                                                                                                                       | the popover fill, a missing edge, or another radius or shadow fails                                                                                                                                                                           |
| FR2      | real-Chromium computed padding and row gaps                      | a card with a title and one value; a card with three labelled rows; a custom `render`; a grouped stack with two sections; a line listed before and after the bars; two grouped stacks next to each other | unequal padding, a 4px row gap, or a custom `render` without the card padding fails; a section gap other than `--spacing-3`, or a heading-to-row gap other than `--spacing-2`, fails; a line row closer than `--spacing-3` to a section fails |
| FR3      | real-Chromium computed font size, weight and color per text part | a card with one unlabelled value; a card with labelled rows; a grouped stack with section headings                                                                                                       | a labelled-row value at body size, at regular weight or in primary color, or a semibold lone value, fails; a section heading in another size, weight or color than a labelled-row value fails                                                 |
| AR1      | real-Chromium contrast of each text part against the card fill   | Core's defaults and Neutral, light and dark                                                                                                                                                              | a text part under 4.5:1 fails                                                                                                                                                                                                                 |
| AR2      | real-Chromium capture on the page and on a card background       | Neutral dark, where the page and the popover color are equal                                                                                                                                             | a card whose edge or shadow does not separate it from the page fails                                                                                                                                                                          |

## Decision log

### DEC-1 — The card uses the surface fill and even padding

**Reference:** `module:ChartTooltip/cardStyle/DEC-1`
**Decider:** `marie-lucas`, `2026-12-22`

The card paints the same surface, edge, corners and shadow as the tooltip in
the visualization guides, and pads evenly with the guides' spacing. The
surface fill keeps the card distinct from the page in dark mode, where a
theme's popover color can equal the page color.

Rejected: `--color-background-popover`, because in Neutral dark mode it is the page color and only the edge and shadow separate the card.

### DEC-2 — Values stay 12px semibold secondary

**Reference:** `module:ChartTooltip/cardStyle/DEC-2`
**Decider:** `marie-lucas`, `2026-12-22`

Values use the supporting text size at semibold weight in the secondary text
color. The card stays compact and covers less of the plot. The weight sets
the value apart from its label.

The Decider's words: "keep values at 12px semibold secondary like the
existing component."

Rejected: 14px semibold primary values, because the card grows and covers more of the plot.

### DEC-3 — Grouped-stack sections sit one step apart under value-style headings

**Reference:** `module:ChartTooltip/cardStyle/DEC-3`
**Decider:** `marie-lucas`, `2026-12-23`

A grouped stack's sections (`module:ChartTooltip/stackSections`) sit
`--spacing-3` apart, one step more than the `--spacing-2` between rows, so a
reader sees where each bar's rows start. The same reasoning gives a row outside the
grouped stack, such as a line series listed before or after the bars, that gap from the sections, so it does
not read as part of the bar next to it. A section heading takes the
labelled-row value style, supporting size at semibold in the secondary text
color, so it reads as part of the card's existing type and adds no new style.

The Decider's choices: "One step more than rows (12 px)" for the gap, and
"Reuse the labelled-row style" for the heading.

Rejected: a section heading in the title's body size or in the primary text
color, which competes with the category title.

## Open questions

None.

## Content boundary

This record does not duplicate the card's placement, open and close rules,
the row keys or value formatting. It links to their canonical owners.
