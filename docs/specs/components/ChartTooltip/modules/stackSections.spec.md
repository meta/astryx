---
schema_version: 3
template_version: 4
kind: module
id: module:ChartTooltip/stackSections
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-23
owners: [marie-lucas, cixzhang]
review_triggers: [behavior, layout, accessibility]
verified_by:
  [
    packages/charts/src/ChartTooltip.test.tsx,
    apps/storybook/stories/charts/Bar.stories.tsx,
  ]
parent_component: component:ChartTooltip
references:
  [
    module:Chart/stackLabel,
    module:ChartTooltip/groupedPlacement,
    module:ChartTooltip/pointMode,
    module:ChartTooltip/hoverTint,
    module:ChartTooltip/cellMode,
    module:ChartTooltip/touchInput,
    spec:AST-115,
  ]
---

# stackSections module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/ChartTooltip.tsx",
    "packages/charts/src/tooltip.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No prop or option. `TooltipSeriesValue` gains two optional fields, `stack` and `stackLabel`, set on the rows of a grouped stack (FR6). The default x-group card changes on charts whose bars use `group` and two or more `stack` names in one group.                                                                                                                                                                                                                                                                                                                                                          |
| Behavior                | On such a chart the default card shows one section per stack, in the order the bars stand in the band. Each section lists its segments' rows in stack order, under the stack's label (`module:Chart/stackLabel`), or with no heading when the stack has no label. No total row. Selection, indicator and placement stay x-group behavior.                                                                                                                                                                                                                                                                     |
| End-user impact         | People who hover or tap a category of a grouped and stacked bar chart see its values organized by bar, such as "2025" with Online and In-store, then "2026" with Online and In-store, so they compare one segment across bars in one look. The card is taller than the flat card by one line per heading and the space between sections.                                                                                                                                                                                                                                                                      |
| Builder impact          | None required. A caller who sets `stackLabel` gets headings; one who does not gets unheaded sections with the same rows. A custom `render` receives the same rows in the same order; on a grouped stack each row also carries `stack` and, when the stack is labelled, `stackLabel`, so a custom card can show the same sections.                                                                                                                                                                                                                                                                             |
| Compatibility/readiness | A changed default card for grouped stacks on the canary charts package: rows grouped by stack, which reorders them when the series interleave stacks, and more space between stacks. Every other chart is unchanged. The two row fields are additive and optional. FR1–FR4 and FR6 gap: the default x-group card lists a grouped stack's rows in one flat list with no sections or headings, and custom-render rows carry no `stack` or `stackLabel`.                                                                                                                                                         |
| Review checks           | Reject a total or other synthetic row; a section for a chart with one stack, stacks without a group, or grouped bars without stacks; a stack name shown as the heading of an unlabelled stack; a section order other than slot order; reordered or regrouped rows passed to a custom `render`; a row `stack` or `stackLabel` outside a grouped stack; an unlabelled stack whose rows get the stack name or an empty string as `stackLabel`; extra work that grows with data rows or runs on pointer moves within one category; a new selection unit, indicator or anchor; a changed explicit `top` placement. |
| Governing rules         | `component:ChartTooltip` FR2–FR5 (draft context: selection, rows, indicator and placement); `module:ChartTooltip/hoverTint` FR1 and `module:ChartTooltip/cellMode` FR8 (indicators); `module:ChartTooltip/touchInput` FR1–FR3 (touch selection); `module:ChartTooltip/groupedPlacement` FR1–FR4 (horizontal placement); `module:Chart/stackLabel` FR2 (the heading text); `spec:AST-115` (row value text).                                                                                                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

On a grouped and stacked bar chart each category holds several bars, one per
stack, and each bar is made of segments. A reader compares one segment across
the bars, such as online orders in 2025 and in 2026, and reads each bar's
make-up. The x-group card already shows every row of the hovered category. This
module organizes those rows by bar: one section per stack, in the order the
bars stand, each headed by the stack's label. The card still describes the
whole category; what selects it, any indicator that marks it and where the
card goes stay as `component:ChartTooltip` and `module:ChartTooltip/groupedPlacement`
describe them.

## Compatibility and migration

- Released default preserved: no for the default card of a grouped stack
  (DEC-2): its rows are grouped by stack, which reorders them when the series
  interleave stacks, and the space between stacks grows. Every other chart's
  card is unchanged.
- Compatibility class: an intentional change to default card content and
  layout, plus two additive optional `TooltipSeriesValue` fields, `stack` and
  `stackLabel` (FR6); no prop, option, renderer signature or option default
  changes
- Migration decision: none needed; DEC-2

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- When the default x-group card is organized in sections (FR1).
- The sections, their order, their rows and their headings (FR2–FR5).
- The rows a custom `render` receives on a grouped stack, and their `stack` and
  `stackLabel` fields (FR6).
- The card's growth and its vertical limit on a grouped stack (FR8).

**Does not own / non-goals**

- The selection unit, the hover indicator, hover dots, the card host and the
  side semantics — owned by `component:ChartTooltip` FR2, FR4, FR5 and FR6.
- Horizontal placement — owned by `module:ChartTooltip/groupedPlacement`.
- The stack label and its resolution — owned by `module:Chart/stackLabel`.
- Row value text — owned by `spec:AST-115` and each series' `formatValue`.
- A stack total or any other synthetic row — not shown (DEC-1).
- Selecting one bar or one segment, a tint per bar or per segment, and
  anchoring the card to a bar's box — uncontracted.
- Keyboard access to the card — uncontracted (`component:ChartTooltip` AR3).
- Point-mode cards — dot-only charts have no bars (`module:ChartTooltip/pointMode`).

## Public API and concepts

| Concept          | Closed values or states                                                                   | Meaning                                                      | Default | Owner                               | Stability    |
| ---------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------- | ----------------------------------- | ------------ |
| grouped stack    | a bar `group` whose shown bar series use two or more distinct `stack` names               | the bars that the default card shows in sections             | none    | `module:ChartTooltip/stackSections` | experimental |
| section          | heading and rows, or rows only                                                            | one stack's rows in the card                                 | none    | `module:ChartTooltip/stackSections` | experimental |
| slot order       | the order of the group's stack names and unstacked bars as each first appears in `series` | the order the bars stand in the band, from the x range start | none    | `component:Chart`                   | experimental |
| row `stack`      | a string, or absent                                                                       | the stack name of a row's series in a grouped stack          | absent  | `module:ChartTooltip/stackSections` | experimental |
| row `stackLabel` | a usable label (`module:Chart/stackLabel` FR3), or absent                                 | that stack's label, as written                               | absent  | `module:ChartTooltip/stackSections` | experimental |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                   | Draft review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------ |
| FR1 | Whenever the default x-group card shows rows, it MUST organize the rows of each grouped stack in sections: a bar `group` whose shown bar series use two or more distinct `stack` names. No prop turns it on or off. A chart with one stack, stacks without a `group`, grouped bars without `stack`, and a group whose bars use one `stack` name keep the flat card of `component:ChartTooltip` FR3, whatever `stackLabel` says.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | DEC-1; DEC-2            | human decision     |
| FR2 | A grouped stack MUST show one section for each of its stack names, in slot order. A section MUST hold the rows of that stack's shown series in `series` order, which is the stack's order from the baseline. A labelled stack's section starts with a heading that shows the stack's label (`module:Chart/stackLabel` FR2): text in the card's supporting size, with no swatch, set apart from the rows. An unstacked bar in the group is a section of its one row, with no heading, in its slot's place.                                                                                                                                                                                                                                                                                                                                                                                           | DEC-1                   | human decision     |
| FR3 | A stack with no label MUST get a section with no heading. Its rows keep their series labels. The space between sections separates it from its neighbours. The stack name MUST NOT show.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-3                   | human decision     |
| FR4 | The card MUST show the x heading first (`component:ChartTooltip` FR3). A grouped stack's sections MUST stand together, in slot order, at the place of the group's first row in the flat card's row order. Rows that belong to no grouped stack keep their order around them, so a line listed before the bars stays above the sections. Two grouped stacks in one chart each show their own sections.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | DEC-1                   | human decision     |
| FR5 | Each row in a section MUST be the row the flat card shows for that series: its swatch, color, label and value text, with missing and non-finite values read as `spec:AST-115` gives them. Every row is labelled. A section whose rows all have no value still shows. The card MUST NOT add a total or any other row that no series defines.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | DEC-1; `spec:AST-115`   | settled            |
| FR6 | A custom `render` MUST receive the same x value and the same rows, in the same order, as on a chart without sections (`component:ChartTooltip` FR3). Each row of a bar series in a grouped stack MUST also carry `stack`, the series' `layout.stack`, and, when that stack has a label (`module:Chart/stackLabel` FR2), `stackLabel`, the label as written. A row whose stack has no label has no `stackLabel` property: the stack name and an empty string never stand in for a missing label. A label that happens to equal its stack name, such as `stack: '2025'` with `stackLabel: '2025'`, is a label and is passed as written. Rows of every other series, including an unstacked bar in a grouped stack, a single stack and grouped bars without stacks, have neither property. Both properties are optional on the exported `TooltipSeriesValue` type; every other row field is unchanged. | DEC-1; DEC-4            | settled            |
| FR7 | Sections MUST NOT change what the card describes or how it is shown: the nearest pointer x selects one category (`component:ChartTooltip` FR2); the hover indicator and hover dots keep their existing behavior for the active mode (`component:ChartTooltip` FR4): enabled, the band tint of `module:ChartTooltip/hoverTint` FR1, or on a chart that holds a heatmap the rules of `module:ChartTooltip/cellMode` FR8; `hoverIndicator={false}` still draws no indicator, and bars get no hover dot. Placement follows `component:ChartTooltip` FR5 and `module:ChartTooltip/groupedPlacement`, explicit `top` included. A touch selection (`module:ChartTooltip/touchInput` FR1–FR3) shows the same sections as a hovering pointer.                                                                                                                                                                | DEC-1                   | settled            |
| FR8 | The card MUST grow by one line for each heading and by the space between sections; it has no maximum height and does not scroll. Its vertical position follows `component:ChartTooltip` FR5: with `auto`, `left` or `right` the card's top is at the plot top before the clamp, so a tall card runs past the plot bottom over the axis labels and legend; with `top` the card ends one gap above the plot top, as on any x-group chart. The vertical clamp then keeps it inside the 8 px viewport margin when it fits, and may move it. FR8 limit: a card taller than the viewport less both margins starts at the top margin and extends past the bottom edge.                                                                                                                                                                                                                                     | current behavior; DEC-1 | human decision     |

### Transformation and precedence order

- **ORD1 — Card content.** Derive the flat rows for the hovered category
  (`component:ChartTooltip` FR3) → find the grouped stacks among the shown
  series (FR1) → group each one's rows into sections in slot order with their
  headings (FR2, FR3) → put each group's sections at the group's first row
  place (FR4) →
  render. A custom `render` takes the flat rows, with their stack fields, before
  grouping (FR6).

### Performance and resources

- **PR1 — Bounded extra work.** Organizing a card in sections adds work that
  grows at most linearly with the number of shown series. It does not grow
  with the number of data rows, and a pointer move within one category adds
  none. The card's size grows with its headings, not with the data.
- **PR2 — No new placement reads.** Placement reads no layout values beyond
  the card size and viewport it already reads.

## Accessibility contract

- **AR1 — Reading order.** The card's content MUST read in its visual order:
  the x heading, then each section's heading, when it has one, followed by its
  rows. A heading is plain text in the card. It adds no heading role, focus
  stop or live announcement, and swatches stay decorative.
- **AR2 — Unchanged association.** The card stays supplemental and has the
  semantics and association gaps of `component:ChartTooltip` AR1–AR3. It
  describes one category and keeps no per-bar or per-segment state.
- **AR3 — Text direction.** Headings and rows follow the card's containing
  text direction, as the flat card's rows do.

## Design relationships

| Anatomy or state | Design requirement | Representation authority                                                                         | Module contract |
| ---------------- | ------------------ | ------------------------------------------------------------------------------------------------ | --------------- |
| Section heading  | none               | prescribed in kind: supporting-size text, no swatch, set apart from the rows; exact type in code | FR2             |
| Section spacing  | none               | prescribed in kind: more space between sections than between rows; exact space in code           | FR2, FR3        |
| Section order    | none               | prescribed: slot order, the order the bars stand                                                 | FR2             |

## Parent and system relationships

- `component:ChartTooltip` (draft context) owns selection, the default rows, the indicator,
  the card host and the vertical rule; this record owns how the default card
  arranges a grouped stack's rows.
- `module:ChartTooltip/groupedPlacement` owns the horizontal placement the
  sectioned card keeps.
- `module:Chart/stackLabel` owns the heading text.
- `component:Chart` (draft context) owns stacking and the slot order of a
  group.

## Verification map

| Contract | Verification                                               | Representative states                                                                                                                                                                                                                                                                                                                 | Mutation or failure expectation                                                                                                                                                                                                   |
| -------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `ChartTooltip` tests                                       | two and three stacks in one group; one stack; stacks without a group; grouped bars without stacks; a group with one stack name and a labelled stack                                                                                                                                                                                   | sections on a non-qualifying chart, or a flat card on a grouped stack, fail                                                                                                                                                       |
| FR2      | `ChartTooltip` tests; real-Chrome check; a generated check | series declared stack by stack and interleaved; an unstacked bar in a grouped stack; a composed tooltip that shows only some series; generated series lists: random orders of two to four stacks with one to three segments each, unstacked bars and lines, checked against an order computed from the series list alone              | a section order other than slot order, or rows out of `series` order, fail                                                                                                                                                        |
| FR3      | `ChartTooltip` tests                                       | no labels; one of two stacks labelled; a label equal to its stack name                                                                                                                                                                                                                                                                | a stack name shown for an unlabelled stack, a heading for an unlabelled stack, or a missing heading for a label equal to its stack name, fails                                                                                    |
| FR4      | `ChartTooltip` tests; the FR2 generated check              | a line listed before and after the bars; two grouped stacks                                                                                                                                                                                                                                                                           | sections placed elsewhere than the group's first row's place, or split by other rows, fail                                                                                                                                        |
| FR5      | `ChartTooltip` tests                                       | a missing and a non-finite value; a section with no values; a series `formatValue`                                                                                                                                                                                                                                                    | a total row, a dropped row or a changed value text fails                                                                                                                                                                          |
| FR6      | `ChartTooltip` tests; type test; the FR2 generated check   | a custom `render` on a grouped stack with and without labels; one of two stacks labelled; a label equal to its stack name; an unstacked bar in the group; a line row; a single stack; grouped bars without stacks; generated series lists with and without labels, which check each row's `stack` and `stackLabel` against its series | rows reordered or regrouped, a field on a row outside a grouped stack, an unlabelled stack whose rows get the stack name or an empty string as `stackLabel`, or a label equal to its stack name that is dropped or changed, fails |
| FR7      | `ChartTooltip` tests; real-Chrome check                    | hover on each bar of a category; touch on a category; `hoverIndicator={false}`; a line beside the bars                                                                                                                                                                                                                                | a changed selection, indicator, dot or placement fails                                                                                                                                                                            |
| FR8      | real-Chrome check                                          | two stacks of two segments and three of three, desktop and phone; `auto`, `left`, `right` and `top`; a viewport shorter than the card                                                                                                                                                                                                 | a scrolled or height-capped card, a `top` card moved to the plot top, or a clamp outside the margin when the card fits, fails                                                                                                     |
| PR1–PR2  | render-count and timing checks                             | moves within one category; moves across categories; 100 series; 10,000 data rows                                                                                                                                                                                                                                                      | extra work that grows with data rows, work on a move within one category, or a new placement read fails                                                                                                                           |
| AR1–AR3  | accessibility-tree check; right-to-left story              | labelled and unlabelled stacks; `dir="rtl"`                                                                                                                                                                                                                                                                                           | a reading order that differs from the visual order, or a new role or focus stop, fails                                                                                                                                            |

## Decision log

### DEC-1 — A grouped stack's card is organized by stack, without totals

**Reference:** `module:ChartTooltip/stackSections/DEC-1`
**Decider:** `marie-lucas`, `2026-12-23`

Hovering a category of a grouped and stacked chart selects the whole
category, as on every x-group chart. The card lists that category's
bars one after the other, each under its stack's label, so a reader compares
one segment across bars in one look and still reads each bar's make-up. The
card shows each series' own value and no total row.

Rejected: a card for the one hovered bar, which needs one hover per bar to
compare a segment across bars.

### DEC-2 — Sections are on by default for every grouped stack

**Reference:** `module:ChartTooltip/stackSections/DEC-2`
**Decider:** `marie-lucas`, `2026-12-23`

A chart that sets `group` and two or more `stack` names already says which
rows form each bar, so the card can show them that way with no new choice. On
a chart without stack labels the change is the grouping and the space between
stacks; the rows and their labels stay the same.

Rejected: a tooltip prop that turns sections on, which every grouped and
stacked chart would set the same way.

### DEC-3 — A stack without a label gets a section with no heading

**Reference:** `module:ChartTooltip/stackSections/DEC-3`
**Decider:** `marie-lucas`, `2026-12-23`

A stack name is an identifier in code, such as `current`, not text written for
a reader or translated. A stack without a label therefore shows no heading. Its
rows keep their series labels, which then usually name the stack themselves,
such as "2025 Online", and the space between sections shows where each bar
starts.

Rejected: the stack name as the heading, which shows code identifiers to
readers in every language.

### DEC-4 — Custom-render rows carry their stack

**Reference:** `module:ChartTooltip/stackSections/DEC-4`
**Decider:** `marie-lucas`, `2026-12-23`

A custom card that shows the same sections as the default card needs each
row's stack and the stack's label. The rows carry them, so the custom card
reads them from the rows instead of keeping its own map from series key to
stack. They are set only where the default card shows sections, so a field on
a row means the same thing as a section in the default card.

Rejected: rows without stack fields, which makes every custom card keep its
own map from series key to stack.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent's
selection, indicator and placement rules, the stack label rules, value
formatting, implementation steps, or audit results. It links to their
canonical owners.
