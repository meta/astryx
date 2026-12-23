---
schema_version: 3
template_version: 4
kind: module
id: module:Selector/alignItemWithAnchor
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-09
owners: [cixzhang, imdreamrunner]
review_triggers: [behavior, layout]
applies_to: [packages/core/src/Layer/alignItemWithAnchor.ts]
verified_by:
  [
    packages/core/src/Layer/alignItemWithAnchor.test.ts,
    packages/core/src/Layer/useLayer.test.tsx,
    packages/core/src/Selector/Selector.test.tsx,
  ]
parent_component: component:Selector
references:
  [architecture:layer-runtime, architecture:layer-runtime/DEC-1, spec:AST-059]
---

# alignItemWithAnchor module contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. `alignItemWithAnchor(getItem, {opticalOffset})` in `Layer/alignItemWithAnchor.ts` is internal and unexported; it returns a `postAdjust` for the layer runtime, built on `postAdjustLayer` (`Layer/postAdjust.ts`).                                                                                                                                                      |
| Behavior                | An adopting layer lines up one inner item with its anchor: the item's block centre, plus the optical offset, sits on the anchor's block centre where the viewport room allows it (FR2). The layer slides within the room between the block gutters and above a software keyboard, and does not flip (FR3, FR4).                                                               |
| End-user impact         | A person who opens Selector's list sees the selected row over the trigger. After a vertical page scroll the list stays on screen at the top or bottom gutter, off the trigger when the trigger has moved past it, in Chrome 144 and later; in Chrome 134 to 143 it stays where the `spec:AST-059` FR4 gap says. Sideways it follows its trigger, as other anchored layers do. |
| Builder impact          | A Core component opts in by passing the returned value as its layer's `postAdjust`. It measures nothing and adds no listener (PR1).                                                                                                                                                                                                                                           |
| Compatibility/readiness | Internal module; no public API change. Authority: current (`cixzhang`, 2026-12-09).                                                                                                                                                                                                                                                                                           |
| Review checks           | Reject a module that reads a box or adds a listener or observer; a component that measures its own list or writes its own margin to line up an item; a post-adjusted layer that takes a position fallback, ends inside a block gutter or under a software keyboard.                                                                                                           |
| Governing rules         | `architecture:layer-runtime` INV23 and DEC-1 (the layer owns placement; a component computes only through the post-adjust signal); `spec:AST-059` FR1 (the gutter) and FR9 (the software keyboard); `component:Selector` FR2 and ORD2 for Selector's adoption.                                                                                                                |

This table is a review projection; the body below is authoritative.

## Intent

Some anchored lists line up an inner item with their trigger: Selector puts its
selected row over the closed trigger, so the choice stays where the person's
eye already is. This module is that one adjustment, shared and opt-in. It turns
the boxes that the layer runtime reads into one distance, through
`postAdjustLayer`, the runtime's opt-in post-adjust code in
`Layer/postAdjust.ts`; the runtime places, clamps and re-places the layer. It contracts that adjustment only: the read,
the write, the clamp's CSS and the scroll-stop step belong to
`architecture:layer-runtime`.

### Adoption

A layer caller CAN adopt this module when its anchored layer shows a list of
rows and one row stands for the trigger's current value. Adoption is explicit:
the adopting component record names this module and the state in which it
adopts it. Selector adopts it in overlay mode only (no explicit placement, no
search; `component:Selector` FR2, ORD2). DropdownMenu does not line up an item
with its trigger and does not adopt it.

## Compatibility and migration

- Released default preserved: yes; Selector's list opens over its trigger.
- Compatibility class: internal module; no public API, prop or theme change.
- Migration decision: `architecture:layer-runtime/DEC-1`.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The distance from the layer's block-start edge to the point that sits on the
  anchor's block centre, computed from the runtime's post-adjust inputs.
- The optical offset an adopter passes.

**Does not own / non-goals**

- Aggregate module protocol, ordering, and composition — owned by
  `component:Selector`.
- Every read of a box, the resize observation, the private properties, the
  clamp, the no-fallback placement and the entrance side after the write —
  owned by `Layer/postAdjust.ts`; the start and stop, the scroll-stop
  re-placement and the adjustment notification — owned by
  `Layer/useLayer.tsx`. Both are `architecture:layer-runtime` (Post-adjust,
  INV23).
- Which item is lined up and the size of the optical offset — owned by the
  adopting component (`component:Selector` FR2).
- The public `useSelectedItemOffset` hook — owned by `component:Selector`.

## Public API and concepts

| Concept         | Closed values or states                                                  | Meaning                                                                                             | Default | Owner                                 | Stability |
| --------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------- | ------------------------------------- | --------- |
| `getItem`       | an element inside the layer, or null                                     | The item to line up with the anchor; the runtime's post-adjust target                               | none    | adopting component                    | internal  |
| `opticalOffset` | a number of pixels                                                       | Added to the item's block centre, so a row whose text sits lower than the trigger's lines up by eye | `0`     | adopting component                    | internal  |
| returned value  | a `postAdjust` from `postAdjustLayer`: `getTarget`, `adjust` and `start` | What the adopter passes to its layer                                                                | none    | `module:Selector/alignItemWithAnchor` | internal  |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                    | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------ |
| FR1 | A layer lines up an item only when its caller passes this module's value as `postAdjust`. A layer without it keeps the runtime's standard anchored placement and fallback orders (`spec:AST-059` FR4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `architecture:layer-runtime/DEC-1`                       | settled            |
| FR2 | `getTarget` returns what `getItem` returns. `adjust` takes the runtime's inputs — the layer's block size, the item's block-start edge inside the layer and the item's block size, in layout pixels without transforms and after the scrolls between them — and returns the item's block-start edge plus half its block size plus `opticalOffset`. That distance is the point of the layer that the runtime puts on the anchor's block centre. With no item, `postAdjustLayer` asks for no distance and the layer keeps its own placement.                                                                                                                                                                                                                                                                           | `architecture:layer-runtime` Post-adjust; current source | settled            |
| FR3 | This placement takes no position fallback (`position-try-fallbacks: none`). Its one position is the clamp, which already keeps the layer inside the room on the block axis, so the layer slides within that room and does not flip across its anchor. It sits over its anchor rather than beside it; the fallback orders of `spec:AST-059` FR4 choose among positions beside an anchor and are not this placement's.                                                                                                                                                                                                                                                                                                                                                                                                | `architecture:layer-runtime/DEC-1`; current source       | settled            |
| FR4 | The layer's block-start edge stays at or below the visible top plus the block gutter, the larger of the two block gutters (`spec:AST-059` FR1). Its block-end edge stays at or above the higher of the viewport's block end minus that gutter and the software keyboard's top (`spec:AST-059` FR9). At a scroll stop the runtime's style-only re-placement resolves the same clamp again (`spec:AST-059` DEC-11), so after a vertical page scroll the layer stays on screen at the top or bottom gutter in Chrome 144 and later; in Chrome 134 to 143 it stays where the `spec:AST-059` FR4 gap says. When its anchor leaves the viewport above or below, the clamp holds it at the block gutter instead of following the anchor; sideways it follows its anchor, as other anchored layers do (`spec:AST-059` FR5). | `spec:AST-059` FR1, FR9, DEC-11; real-Chromium geometry  | settled            |

### Transformation and precedence order

- **ORD1 — The adopter's placement choice comes first.** The module applies
  only where the adopting component passes it; an explicit placement the
  component honors instead wins (`component:Selector` ORD2).

### Performance and resources

- **PR1 — No reads and no listeners.** The module reads no box, adds no
  listener or observer and holds no state. `adjust` is a pure computation of its inputs. The runtime's opt-in post-adjust code (`Layer/postAdjust.ts`)
  does every read: once after the layer shows and again when the layer's
  block size changes, never on scroll (`architecture:layer-runtime` INV23).

## Accessibility contract

- **AR1 — Placement only.** The module moves no focus and changes no role,
  name, state or reading order; the adopting component keeps them.

## Design relationships

No current design spec is linked. Which item lines up and its optical offset
are the adopting component's (`component:Selector` FR2).

## Parent and system relationships

- `component:Selector` owns aggregate module protocol, ordering, and
  composition, and its adoption of this module (FR2).
- `architecture:layer-runtime` owns the post-adjust signal, the read and the
  clamp in `Layer/postAdjust.ts`, the scroll-stop re-placement and the
  adjustment notification (INV23, DEC-1).
- `spec:AST-059` owns the gutter (FR1) and the software keyboard's inset (FR9)
  that the clamp keeps.

## Verification map

| Contract | Verification                                                                                                                                                                                                | Representative states                                                                                                              | Mutation or failure expectation                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| FR1      | `Selector.test.tsx` "places the default selected-item overlay by CSS, clamped to the gutter and the room above a keyboard, with no position fallback"                                                       | Selector in overlay mode                                                                                                           | A Selector overlay without the clamp, or with its own margin, fails                         |
| FR2      | `alignItemWithAnchor.test.ts`; `Selector.test.tsx` overlay cases (the untransformed row centre plus 1 px); `useLayer.test.tsx` "keeps the layer's own placement when a postAdjust has no target"            | an optical offset of 1 and of 0; a row under the entrance transform                                                                | A distance that drops half the item, the optical offset, or reads a transformed box fails   |
| FR3      | `useLayer.test.tsx` "reads a postAdjust once as the layer shows and, at a scroll stop, only notifies" and `Selector.test.tsx` (`position-try-fallbacks: none`)                                              | a post-adjusted layer and Selector's overlay                                                                                       | A fallback list on the layer fails                                                          |
| FR4      | `Selector.test.tsx` (the clamp names the block gutter and the keyboard inset); real Chromium 149, 158 and 159: Selector's list at open and after a page scroll and its stop                                 | at open over the trigger; after a page scroll that carries the trigger past the block start; in a panned page with the keyboard up | A list inside the 16 px gutter, under the keyboard, or off screen after a scroll stop fails |
| PR1      | `alignItemWithAnchor.test.ts` (the distance comes from the inputs alone, with a detached element and with none); a source check of `Layer/alignItemWithAnchor.ts` for a box read, a listener or an observer | an item, no item                                                                                                                   | A box read, listener or observer in the module fails the source check                       |

## Decision log

### DEC-1 — Lining up an inner item is a shared opt-in module over the post-adjust signal

**Reference:** `module:Selector/alignItemWithAnchor/DEC-1`
**Decider:** `cixzhang`, `2026-12-09`

Lining up an inner item with the trigger is a post-adjustment the adopting
component asks for; the layer passes the inputs and owns the result
(`architecture:layer-runtime/DEC-1`). The adjustment is one module so that any
layer caller with the same need adopts it rather than building its own. The
owner, 2026-12-09 11:14 PT: "If it's an additional behavior we could
modularize it and share it". Rejected: a Selector-only computation inside
Selector, because a second component with the same need would copy it.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures/examples, parent aggregate
protocol or ordering, current audit results, implementation steps, or
family/design/system rules. It links to their canonical owners.
