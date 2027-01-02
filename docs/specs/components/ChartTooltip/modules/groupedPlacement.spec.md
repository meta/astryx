---
schema_version: 3
template_version: 4
kind: module
id: module:ChartTooltip/groupedPlacement
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-11
owners: [marie-lucas, cixzhang]
review_triggers: [behavior, layout]
verified_by:
  [
    packages/charts/src/ChartTooltip.test.tsx,
    apps/storybook/stories/charts/Tooltip.stories.tsx,
  ]
parent_component: component:ChartTooltip
references:
  [spec:AST-027, architecture:layer-runtime, module:ChartTooltip/pointMode]
---

# groupedPlacement module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/ChartTooltip.tsx",
    "packages/charts/src/cardPlacement.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No prop, signature or option default changes. Grouped `auto`'s rendered placement changes on purpose (DEC-1).                                                                                                                                                                                                             |
| Behavior                | In x-group mode, `auto` prefers the right of the hovered x when the card fits there with the 8 px viewport margin, and the left otherwise; both modes use the same margin-aware fit policy (`module:ChartTooltip/pointMode` FR7). The clamp then holds the card inside the viewport margin when the card is small enough. |
| End-user impact         | People who hover near the right edge of the viewport see the grouped card open on the left with its 8 px gap when it fits there, instead of being pushed into its gap on the right. When neither side fits, the card can still cover the hovered x. Away from the right edge, nothing changes.                            |
| Builder impact          | None.                                                                                                                                                                                                                                                                                                                     |
| Compatibility/readiness | A grouped `auto` card near the right edge prefers the left up to 8 px earlier than before (DEC-1). Explicit `left`, `right` and `top` and the vertical origin are unchanged.                                                                                                                                              |
| Review checks           | Reject a grouped `auto` fit test that ignores the 8 px viewport margin the clamp keeps; a fit policy that differs from point mode's; a promise of a gap that the clamp removes; a promise that an oversized card stays inside the viewport.                                                                               |
| Governing rules         | `component:ChartTooltip` FR5 (side semantics, as described there); `module:ChartTooltip/pointMode` FR7 (the matching point-mode policy); `spec:AST-027` FR7 and FR8 (the card is a Layer in the top layer).                                                                                                               |

This table is a review projection; the body below is authoritative.

## Intent

A grouped tooltip card sits one card gap from the hovered x when it fits on its
side. The hovered x is the x of the resolved point nearest the pointer in x,
which Chart's pointer event carries; a bar with no value still has its slot's
point. On a band scale that is the band centre for a line, a lone bar or a
single stack of bars, and the centre of the nearest bar for grouped bars. On a
chart that also draws another mark with a point per category, such as a line,
dots, an area, a band or error bars, that mark's point at the band centre can
be the nearest instead. So the card can move from one bar of a group to the
next while it shows the same category. On a bar or band wider than two gaps the
card covers part of it, and in a group it can also cover the bars beside the
hovered one. This module owns which side grouped (x-group) `auto` prefers and
when it prefers the left, and it describes the clamp that follows. Both modes
use the same margin-aware fit policy: point mode measures from the picked
point's highlight, grouped mode from the hovered x.

This record contracts grouped `auto`'s preferred horizontal coordinate. It
describes the existing horizontal clamp so that the `auto` rule can be read
with it. Explicit `left`, `right` and `top`, the vertical origin and every
other x-group behavior stay with `component:ChartTooltip`.

## Compatibility and migration

- Released default preserved: yes, except that a grouped `auto` card whose
  right side would end inside the 8 px viewport margin now prefers the left
  (DEC-1)
- Compatibility class: an intentional change to rendered placement; no prop,
  signature or option default changes
- Migration decision: none needed; DEC-1

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The preferred side and coordinate for grouped `auto` (FR1, FR2).
- The description of the horizontal clamp that follows, and what it does not
  promise for an oversized card (FR3, FR4).

**Does not own / non-goals**

- Side semantics in general, explicit `left`, `right` and `top`, and the
  vertical origin at the plot top — owned by `component:ChartTooltip` FR5.
  FR3 describes only the clamp they share.
- Point-mode placement — owned by `module:ChartTooltip/pointMode` FR7.
- Card host and top-layer promotion — owned by `component:ChartTooltip`,
  `spec:AST-027` and `architecture:layer-runtime`.
- Mirrored charts — uncontracted.

## Public API and concepts

| Concept         | Closed values or states | Meaning                                                                                         | Default | Owner                                  | Stability    |
| --------------- | ----------------------- | ----------------------------------------------------------------------------------------------- | ------- | -------------------------------------- | ------------ |
| card gap        | 8 CSS px                | the space between the hovered x and the near side of a grouped card at its preferred coordinate | 8       | `module:ChartTooltip/groupedPlacement` | experimental |
| viewport margin | 8 CSS px                | the space the clamp keeps between a card and each viewport edge, when the card is small enough  | 8       | `module:ChartTooltip/groupedPlacement` | experimental |
| preferred x     | a CSS px coordinate     | the card's left edge that `auto` chooses before the clamp                                       | none    | `module:ChartTooltip/groupedPlacement` | internal     |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                          | Basis                        | Draft review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------ |
| FR1 | In x-group mode, `auto`'s preferred x MUST be one card gap right of the hovered x when the card's right edge then ends at or before the viewport width less the viewport margin. A card that ends exactly at the margin keeps the right. The clamp (FR3, FR4) then applies.                                                                                                                                                        | DEC-1; pointMode FR7         | human decision     |
| FR2 | In x-group mode, `auto`'s preferred x MUST put the card's right edge one card gap left of the hovered x when its right edge would end inside the viewport margin at the right preferred x. The fit policy is the one `module:ChartTooltip/pointMode` FR7 uses, measured from the hovered x instead of the picked point's highlight. The clamp (FR3, FR4) then applies, so the gap holds only when the card fits on the left.       | DEC-1; pointMode FR7         | human decision     |
| FR3 | After the preferred x is chosen, the card's left edge MUST be clamped to the range from the viewport margin to the viewport width less the card width and the margin. A card that fits on neither side starts at the viewport margin and may cover the hovered x. Explicit `left` and `right` request a physical side before the clamp; with no room on that side, the clamp can move them into their gap or across the hovered x. | current behavior; DEC-1      | human decision     |
| FR4 | A card wider than the viewport less both margins MUST start at the viewport margin. It may extend past the far edge; no containment is promised. Custom-rendered content keeps its caller-owned size.                                                                                                                                                                                                                              | current behavior; parent FR5 | human decision     |

### Transformation and precedence order

- **ORD1 — Grouped horizontal placement.** The explicit side's coordinate, or
  for `auto` the preferred x from FR1 and FR2, then the clamp (FR3, FR4). The
  fit test reads the card's measured width before the clamp.

### Performance and resources

- **PR1 — No new layout reads.** The fit test uses the card width and viewport
  width that placement already reads.

## Accessibility contract

- **AR1 — Unchanged.** Placement does not change the card's content, focus or
  association; `component:ChartTooltip` keeps those.

## Design relationships

| Anatomy or state       | Design requirement | Representation authority                                                  | Module contract |
| ---------------------- | ------------------ | ------------------------------------------------------------------------- | --------------- |
| Card side under `auto` | none               | prescribed: the right, then the left, by point mode's margin-aware policy | FR1, FR2        |
| Card gap and margin    | none               | prescribed: 8 CSS px each, the gap at the preferred x only                | FR1–FR4         |

## Parent and system relationships

- `component:ChartTooltip` owns side semantics, explicit `left`, `right` and
  `top`, the vertical origin and every other x-group behavior; this record
  owns grouped `auto`'s preferred horizontal coordinate and describes the
  clamp after it.
- `module:ChartTooltip/pointMode` FR7 holds the matching point-mode policy;
  both modes use the same margin-aware fit test, from different reference
  points.

## Verification map

| Contract | Verification                                      | Representative states                                        | Mutation or failure expectation                                                                             |
| -------- | ------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| FR1      | `ChartTooltip` placement tests                    | room on the right; a card that ends exactly at the margin    | a card that leaves the right at exactly the margin, or does not start one gap right of the hovered x, fails |
| FR2      | `ChartTooltip` placement tests; real-Chrome check | a card that would end inside the margin; desktop and phone   | a card that keeps the right and is pushed into its gap, fails                                               |
| FR3      | `ChartTooltip` placement tests                    | no room on either side; explicit `right` near the right edge | a clamped card outside the margin, or an explicit side not clamped, fails                                   |
| FR4      | `ChartTooltip` placement tests                    | a card wider than the viewport less both margins             | a start other than the viewport margin fails                                                                |

## Decision log

### DEC-1 — Grouped `auto` prefers the left at the viewport margin

**Reference:** `module:ChartTooltip/groupedPlacement/DEC-1`
**Decider:** `marie-lucas`, `2026-12-10`

A grouped card near the right edge prefers the left of the hovered x when its
right side would end inside the 8 px viewport margin, so that a card that fits
on the left keeps its gap instead of being pushed into it by the clamp. The fit
policy is the one point mode uses.

Rejected: keeping the full-viewport fit test, which pushes a card that ends in
the last 8 px into its own gap.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent's
side semantics, point-mode placement, implementation steps, or audit results.
It links to their canonical owners.
