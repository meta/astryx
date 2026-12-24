---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/stackLabel
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-23
owners: [marie-lucas, cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [packages/charts/src/marks/marks.test.tsx, packages/charts/src/Chart.test.tsx]
parent_component: component:Chart
references:
  [
    module:ChartTooltip/stackSections,
    module:Chart/dataTable,
    spec:AST-002,
    spec:AST-115,
  ]
---

# stackLabel module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/charts/src/marks/bar.tsx", "packages/charts/src/types.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `bar()` takes an optional `stackLabel: string`. The series definition carries it as `layout.stackLabel`, beside `layout.stack`. No other prop, field or export.                                                                                                                               |
| Behavior                | A stack's label is the first usable `stackLabel` among the bar series with that `stack` name, in `series` order. A blank or non-string value is no label. A label on a series without `stack`, or a second different label for one stack, is ignored, with one development warning per chart. |
| End-user impact         | People who read a grouped and stacked bar chart see each stack named in the tooltip card, such as "2025" and "2026", in the caller's own words and language (`module:ChartTooltip/stackSections`). Nothing else they see changes.                                                             |
| Builder impact          | Optional. A caller names a stack once, on any of its series. Omitting it adds no label-specific change; a grouped stack's card without labels follows `module:ChartTooltip/stackSections` FR3.                                                                                                |
| Compatibility/readiness | Additive on the canary charts package (DEC-1). Outside the card a series label reads as written (DEC-2). FR1–FR4 gap: `bar()` takes no `stackLabel`, a series definition has no `layout.stackLabel`, and Chart resolves no stack label and gives no ignored-label warning.                    |
| Review checks           | Reject a label that changes stacking, slots, colors, the legend, the data table or the accessible name; a stack identity read from the label instead of `stack`; a label that Astryx translates, trims for display, changes in case or abbreviates; a warning in a production build.          |
| Governing rules         | `component:Chart` (draft context: series definitions and layout); `module:ChartTooltip/stackSections` FR2 (the heading that shows the label); `spec:AST-002` (public API).                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

A bar's `stack` names which series pile into one bar, but that name is an
identifier in code, such as `current`. A reader needs display text, such as
"2026", and in their own language. `stackLabel` is that display text. It
belongs to the stack, not to one segment, and the caller writes it once on any
series of the stack.

This record owns the option, how one label per stack resolves, and what makes
a value usable. Where the label shows is owned by its readers: the tooltip
card's section heading and the `stackLabel` field of custom-render rows
(`module:ChartTooltip/stackSections` FR2, FR6).

## Compatibility and migration

- Released default preserved: yes for this option. Omitting `stackLabel`
  adds no label-specific change. How the default card arranges a grouped
  stack, with or without labels, is `module:ChartTooltip/stackSections`.
- Compatibility class: additive; one optional `bar()` option and one optional
  series layout field.
- Migration decision: none needed; DEC-1.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `stackLabel` option of `bar()` and the `layout.stackLabel` field of a
  series definition (FR1).
- Resolving one label per stack name and the usable-value rule (FR2, FR3).
- The development warnings for an ignored label (FR4).
- The display-text rule: the caller's text, as given (FR5).

**Does not own / non-goals**

- Stacking, slots in a group, stack order and stack identity — owned by
  `component:Chart`; the `stack` string stays the identity.
- Showing the label — owned by its readers, the tooltip card heading and the
  custom-render row field (`module:ChartTooltip/stackSections` FR2, FR6).
- Legend items: the derived legend reads no stack label. Whether it merges
  items that share a label and a color is owned by the legend's records
  (`component:ChartLegend`).
- Series names outside the card: the default accessible name and the derived
  legend read each series label as written (DEC-2).
- A stack total — uncontracted.

## Public API and concepts

| Concept     | Closed values or states                        | Meaning                                                         | Default | Owner                     | Stability    |
| ----------- | ---------------------------------------------- | --------------------------------------------------------------- | ------- | ------------------------- | ------------ |
| stack label | a string with at least one non-whitespace char | display text for the stack named by the same series' `stack`    | none    | `module:Chart/stackLabel` | experimental |
| no label    | omitted, blank or non-string                   | the stack has no display text; readers apply their own fallback | omitted | `module:Chart/stackLabel` | experimental |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                  | Basis                 | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | ------------------ |
| FR1 | `bar()` MUST accept an optional `stackLabel` string and carry it unchanged on the series definition as `layout.stackLabel`, beside `layout.stack`. A series definition built by the caller MAY set `layout.stackLabel` itself, with the same meaning.                                                                                                                                | DEC-1                 | settled            |
| FR2 | The label of a stack MUST be the first usable `layout.stackLabel` among the bar series in the chart's `series` whose `layout.stack` is that stack name, in `series` order. A stack name is one stack across the chart, as for stacking. A stack with no usable label has no label.                                                                                                   | DEC-1                 | settled            |
| FR3 | A usable label MUST be a string that contains at least one character that is not whitespace. An omitted, empty, whitespace-only or non-string value MUST count as no label, with no warning.                                                                                                                                                                                         | DEC-1                 | settled            |
| FR4 | A usable label on a series without `layout.stack`, and a usable label that differs from the label its stack already resolved to (FR2), MUST be ignored. In development, Chart MUST warn once per mounted chart, naming each ignored series key and stack name; it MUST NOT warn in production. An equal label repeated on more series of one stack is not ignored and does not warn. | DEC-1                 | settled            |
| FR5 | A label MUST be shown as the caller wrote it. Astryx does not translate, trim, change the case of or abbreviate it; the caller supplies text in the reader's language, as for a series `label`. It renders in its container's text direction.                                                                                                                                        | DEC-1; `spec:AST-115` | settled            |
| FR6 | A label MUST NOT change stacking, slots in a group, stack order, colors, palette slots, the y domain, the legend, the data table (`module:Chart/dataTable`) or the chart's accessible name. Only its readers show it.                                                                                                                                                                | DEC-1                 | settled            |

### Transformation and precedence order

- **ORD1 — Label resolution.** Read each bar series' `layout.stack` and
  `layout.stackLabel` in `series` order → drop values that are not usable
  (FR3) → the first usable value of each stack name wins (FR2) → warn in
  development for each ignored value (FR4).

### Performance and resources

- **PR1 — Bounded work.** Resolving labels costs at most linear work in the
  number of series. It does not grow with data rows, and a pointer move adds
  none.

## Accessibility contract

- **AR1 — Caller text.** A label is read as the caller wrote it (FR5), so
  its language and wording are the caller's. Astryx adds no text to it.
- **AR2 — No new semantics.** The label adds no role, name or focus stop. Its
  readers own how it is exposed (`module:ChartTooltip/stackSections` AR1).

## Design relationships

| Anatomy or state | Design requirement | Representation authority                  | Module contract |
| ---------------- | ------------------ | ----------------------------------------- | --------------- |
| Stack label text | none               | caller-owned text, shown as written (FR5) | FR5             |

## Parent and system relationships

- `component:Chart` (draft context) owns series definitions, stacking and grouped slots; this
  record owns only the stack's display label.
- `module:ChartTooltip/stackSections` reads the resolved label for its section
  headings.
- `spec:AST-002` governs the public API addition.

## Verification map

| Contract | Verification                                     | Representative states                                                                                                                                                                                                            | Mutation or failure expectation                                                               |
| -------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| FR1      | mark tests                                       | `bar()` with and without `stackLabel`; a caller-built series definition with `layout.stackLabel`                                                                                                                                 | a label missing from `layout`, or changed on the way, fails                                   |
| FR2      | Chart tests; a generated check                   | label on the first, a middle and the last series of a stack; two stacks; one stack name in two groups; generated series lists with labels on random series, checked against the first usable label of each stack in series order | a label taken from a later series when an earlier one is usable, or per group, fails          |
| FR3      | Chart tests; a generated check                   | `''`, `'  '`, a number at runtime, omitted; generated strings, including whitespace-only ones                                                                                                                                    | a blank or non-string value that becomes a label, or warns, fails                             |
| FR4      | Chart tests in development and production builds | label without `stack`; two different labels in one stack; the same label twice                                                                                                                                                   | a missing development warning, a second warning on re-render, or any production warning fails |
| FR5      | tooltip tests; real-Chrome check                 | a label with leading spaces, mixed case and a right-to-left label                                                                                                                                                                | a changed string fails                                                                        |
| FR6      | Chart tests                                      | the same chart with and without labels                                                                                                                                                                                           | any change to paths, colors, legend items, table cells or the accessible name fails           |

## Decision log

### DEC-1 — A stack's display label is a `bar()` option

**Reference:** `module:Chart/stackLabel/DEC-1`
**Decider:** `marie-lucas`, `2026-12-23`

A grouped and stacked chart needs display text for each stack, and the stack
name is a code identifier. The label sits beside `stack` on the series, so a
chart and a composed tooltip that read the same `series` read the same label,
and a caller names each stack once. It is optional: without it a stack has no
display text, and its readers apply their own fallback.

Rejected: a Chart-level map from stack name to label, which names each stack a
second time away from its series.

### DEC-2 — Outside the card a series label reads as written

**Reference:** `module:Chart/stackLabel/DEC-2`
**Decider:** `marie-lucas`, `2026-12-23`

The tooltip card shows a series under its stack's heading, so a series label
can be short, such as "Online". Everywhere else a series label reads as the
caller wrote it: the chart's default accessible name, used when the chart has
no `title`, lists the series labels, and the derived legend shows them as
`component:ChartLegend` derives its items. Astryx composes no name from a stack
label and a series label, so two series with the same short label read the
same there.

Rejected: a name composed from the stack label and the series label through a
localized message wherever no stack heading shows.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, stacking and
grouping rules, the card's layout, implementation steps, or audit results. It
links to their canonical owners.
