---
schema_version: 3
template_version: 5
kind: component
id: component:TabList
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-21
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, accessibility]
verified_by:
  [
    packages/core/src/TabList/TabList.test.tsx,
    apps/storybook/stories/TabList.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs: []
architecture:
  [architecture:container-padding, architecture:public-component-api]
contributing: [contributing:api-conventions]
system_specs: [spec:AST-002/DEC-1, spec:AST-002/DEC-2, spec:AST-017/DEC-1]
---

# TabList component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `edge?: 'padded' \| 'outset' \| 'bleed'` (default `'padded'`) from the shared `edge` vocabulary; `isFullBleed` is a deprecated alias of `edge="bleed"` and is removed in the next minor release.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Behavior                | `padded` applies no edge compensation. Under `outset`, the first tab's content, its label and selected indicator, and the last tab's when the tabs reach the strip's end, moves outward by the smaller of that tab's own inline inset and the host's inline padding, so the label sits on the content line when the host's padding is at least that inset; that tab's hover and focus paint reach into the host's padding by the same amount, and the TabList box and divider rail stay on the content line, and the strip does not clip that paint. This matches the same TabList in a Toolbar's start slot. Under `bleed`, the TabList box and its divider reach the host's padding edge, and the edge tabs' paint reaches it only when the host's padding is at most that tab's own inset. No edge value moves paint past the host's padding edge. Both preserve tab interaction padding, focus-ring room, overflow controls, selection-indicator geometry, and the optional divider rail, and use List's edge amounts. |
| End-user impact         | A tab bar lines up with the heading above it and the content below it, and its edge tabs remain fully interactive without clipped focus, selection, overflow, or divider treatment.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Builder impact          | One `edge` value replaces hand-written edge alignment. Existing `isFullBleed` callsites keep working during the deprecation window and migrate mechanically to `edge="bleed"`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Compatibility/readiness | `edge` is additive and the omitted default is unchanged, except that a theme `paddingInline` on `tab` or `tab-menu` also insets the selected indicator (FR8); removing the released legacy prop is a separately implemented breaking change in the next minor release (DEP-0019, CLN-0031).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Review checks           | Reject a behavior change disguised as a rename, an `outset` amount taken from a spacing token instead of the tab's own inset, paint past the host's padding edge, `flush` or per-edge values without overflow/indicator proof, or early removal of the legacy prop.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Governing rules         | `architecture:container-padding/DEC-1`, `INV9–INV11`, `INV13`; `spec:AST-002/DEC-1–DEC-2`; `spec:AST-017/DEC-1`, `FR28`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

TabList's edge treatments come from the shared `edge` vocabulary, whose
amounts `architecture:container-padding/DEC-1` defines, with the same math as
List (`component:List/FR4–FR5`). `padded` applies no compensation. `outset` moves the first tab's content, its label and selected indicator, and
the last tab's when the tabs reach the strip's end, outward by that tab's own
inset (FR8), never past the host's padding edge, so
the label sits on the content line when the host's padding is at least that
inset; the TabList box and divider stay on the content line, and the strip does not clip the edge tabs' paint, as for a
TabList in a Toolbar's start slot. `bleed` consumes the full inherited host
inset, read from the container's published padding, moves visible edge-tab
content toward the surrounding content line, and retains Tab-owned interaction
padding plus TabList-owned divider, overflow, and indicator geometry. In both,
content reaches the host line only when that inset is at least the edge tab's
own inset. The released `isFullBleed` name is misleading because
the strip keeps a content line: it restores uncovered content inset after the
outer box expands, which `architecture:container-padding` names `bleed`.

## Compatibility and migration

- Released default preserved: `yes`; omission keeps current TabList geometry,
  except that a theme `paddingInline` on `tab` or `tab-menu` also insets the selected indicator (FR8).
- Visual default: a theme that sets `paddingInline` on `tab` or `tab-menu` also
  insets each selected indicator by that padding (FR8), and under `bleed` and
  `isFullBleed` the strip pads back by each edge stop's own padding rather than
  by the default tab inset, so each edge label reaches the content line when the host's padding
  is at least it (FR1). Both are nonbreaking visual-default changes under
  `spec:AST-017/FR3`.
- Compatibility class: `edge` is additive while the released `isFullBleed` prop
  remains; removing that prop is a breaking change in the next minor release
  under `spec:AST-017/DEC-1`.
- Controlled/uncontrolled behavior: active-value control is unchanged.
- Migration decision: `component:TabList/DEC-1` and `component:TabList/DEC-4`
  (DEP-0019); `outset` needs no migration (`component:TabList/DEC-3`).

During the compatibility window:

- `edge="bleed"` is the canonical spelling, and omitted `edge` means `padded`;
- omitted `edge` plus `isFullBleed={true}` selects `bleed`;
- `isFullBleed` is deprecated and maintained examples use the canonical prop;
- if both props are supplied, explicit `edge` is canonical and the legacy
  boolean cannot override it.

The deprecating release ships an `astryx upgrade` codemod that rewrites
`isFullBleed` to `edge="bleed"` (`spec:AST-017/FR28`). The removal release MUST
include a `[breaking]` Changeset for `@astryxdesign/core` and consumer release
notes.

### DEP-0019 — Deprecate `isFullBleed` on TabList

| Field            | Value                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id               | `DEP-0019`                                                                                                                                                                                                                                                                                                                                                                                    |
| cleanup          | `CLN-0031`                                                                                                                                                                                                                                                                                                                                                                                    |
| package          | `@astryxdesign/core`                                                                                                                                                                                                                                                                                                                                                                          |
| surface          | The `isFullBleed` prop on `TabList`                                                                                                                                                                                                                                                                                                                                                           |
| old contract     | `isFullBleed={true}` selects the `bleed` geometry of FR1–FR2; omitted or `false` selects `padded`                                                                                                                                                                                                                                                                                             |
| replacement      | `edge="bleed"` (FR3)                                                                                                                                                                                                                                                                                                                                                                          |
| direct authority | `component:TabList/DEC-4`. Owner: `cixzhang`                                                                                                                                                                                                                                                                                                                                                  |
| warning          | Static `@deprecated` metadata on the prop names `edge="bleed"` and `astryx upgrade`; consumer docs and the release notes name `DEP-0019`. No production runtime warning (`spec:AST-017` FR29, FR29a). When `edge` and `isFullBleed` are both given, `edge` wins (FR4), and a development-only diagnostic names the ignored prop (`spec:AST-017` FR29's coexistence case)                      |
| migration        | Mechanical: `isFullBleed` and `isFullBleed={true}` become `edge="bleed"`; `isFullBleed={false}` is removed; `isFullBleed` beside a fixed-string `edge` is removed                                                                                                                                                                                                                             |
| codemod          | An `astryx upgrade` codemod, available in the release that deprecates the prop (`spec:AST-017` FR28). It rewrites the static cases above and keeps `isFullBleed`, marked for the caller, where it cannot prove the result: a computed `edge`, a dynamic `isFullBleed` value, or a `TabList` that also spreads props. It leaves `ScrollableArea`'s and `Divider`'s own `isFullBleed` unchanged |
| downstream       | In the deprecating release, Core's docs, stories, templates, and examples teach only `edge` (`spec:AST-017` FR29b)                                                                                                                                                                                                                                                                            |
| transition       | no prior transition                                                                                                                                                                                                                                                                                                                                                                           |
| state            | `proposed`                                                                                                                                                                                                                                                                                                                                                                                    |
| target plan      | `CLN-0031` in 0.8.0, the next minor release                                                                                                                                                                                                                                                                                                                                                   |

### CLN-0031 — Remove `isFullBleed` from TabList

| Field       | Value                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------- |
| id          | `CLN-0031`                                                                                                |
| lifecycle   | `DEP-0019`                                                                                                |
| delta       | `TabList` no longer accepts `isFullBleed`; `edge="bleed"` is the only spelling of FR1–FR2's geometry      |
| replacement | `edge="bleed"` (FR3)                                                                                      |
| codemod     | 0.8.0's `astryx upgrade` runs DEP-0019's rewrite over any remaining site and reports what it cannot prove |
| rollback    | Restore the prop from the final-patch baseline                                                            |
| state       | `pending` — lands in 0.8.0, a declared minor, with its `[breaking]` Changeset                             |

## Ownership boundary

**Owns**

- The TabList-wide `padded`, `outset`, and `bleed` edge treatments and the
  compatibility alias.
- The relationship between the outer TabList box, inner strip padding, edge tabs,
  focus-ring room, overflow controls, and selection indicator.
- The inset each Tab and TabMenu trigger keeps and corrects by at the strip's
  edges.
- Which logical edges are supported by the public modes.

**Does not own / non-goals**

- Host padding publication, nesting, or overlay resets — owned by
  `architecture:container-padding`.
- Button or List edge projections.
- The `flush` value, or per-edge application, without separate proof and owner
  approval.
- A toolbar's alignment of its own edge items, which `outset` defers to (FR9).
- A change to navigation/tab semantics, selection state, keyboard behavior, or
  overflow ownership.

## Public concepts

| Concept        | Closed values or states              | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Availability by variant/orientation/state                                                              | Default            | Owner               | Stability  | Invalid-value behavior                       |
| -------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------ | ------------------- | ---------- | -------------------------------------------- |
| Edge treatment | omitted, `padded`, `outset`, `bleed` | `bleed`: consume both inherited inline host insets and move edge-tab content toward the host lines while retaining local interaction and strip-owned geometry; `outset`: the first tab's label and selected indicator, and the last tab's when the tabs reach the strip's end, move outward by the smaller of that tab's own inset and the host inset, so the label sits on the content line when the host's padding is at least that inset, while the TabList box and divider stay on the content line and the strip does not clip the edge tabs' paint; `padded`: current default geometry, with no compensation | Navigation and tabs patterns across current layout/overflow states; `outset` equals `padded` under FR9 | omitted (`padded`) | `component:TabList` | accepted   | Other values are rejected by the public type |
| Legacy alias   | omitted, `false`, `true`             | Compatibility spelling for `padded` or `bleed`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Until the next minor release (DEP-0019)                                                                | omitted/`false`    | `component:TabList` | deprecated | `true` maps to `bleed`; explicit `edge` wins |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                                                                | Status            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------- |
| FR1 | The current opt-in MUST remain the `bleed` treatment: the outer TabList box consumes the full inherited inline host inset, read from the container's published padding, and any `hasDivider` rail spans that expanded width; the inner strip restores `max(host inset - edge-stop inset, 0)` at each logical edge, where the edge-stop inset is that edge stop's own inset (FR8). Each edge stop's content, its label and selected indicator, reaches the host line only when the host inset is at least that stop's own inset; otherwise it moves toward that line without crossing the host boundary. This is List's `bleed` (`component:List/FR5`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `architecture:container-padding/DEC-1`; `component:TabList/DEC-1`                                    | Accepted contract |
| FR2 | Compensation MUST preserve Tab interaction padding, focus-ring room, overflow detection and controls, scroll access, selection-indicator geometry, and the optional divider rail's expanded inline span.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source plus owner direction                                                                  | Accepted contract |
| FR3 | `edge?: 'padded' \| 'outset' \| 'bleed'` MUST be the canonical API, with `bleed` selecting FR1–FR2 geometry, `outset` selecting FR7 geometry, and `padded` the omitted default, without changing any of them except, under a theme `paddingInline` on `tab` or `tab-menu`, FR8's indicator inset and, under `bleed` and `isFullBleed`, FR1's pad-back, which follows each edge stop's own padding rather than the default tab inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `architecture:container-padding/INV10`; `component:TabList/DEC-1`; `component:TabList/DEC-3`         | Accepted contract |
| FR4 | During the deprecation window, omitted `edge` plus `isFullBleed={true}` MUST produce the canonical `bleed` behavior. Explicit `edge` MUST remain authoritative when both props are supplied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Compatibility decision; `component:TabList/DEC-4`                                                    | Accepted contract |
| FR5 | `isFullBleed` MUST be removed in the next minor release only after maintained docs/examples use `edge`, both paths have compatibility evidence, and the removal includes a `[breaking]` Changeset. The `astryx upgrade` codemod that rewrites existing usage ships with the deprecation (DEP-0019, CLN-0031).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `component:TabList/DEC-1`; `component:TabList/DEC-4`; `spec:AST-017/DEC-1`, `FR28`                   | Accepted contract |
| FR6 | `flush` and per-edge application MUST remain rejected until overflow, clipping, scroll-control, focus-ring, indicator, direction, and theme-padding evidence receives owner approval.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Shared edge vocabulary and TabList boundary                                                          | Accepted boundary |
| FR7 | Under `edge="outset"` the first tab's content, its label and selected indicator, and the last tab's when the tabs reach the strip's end, MUST move outward by the smaller of that tab's own inline inset (FR8) and the host's inline padding, so the label sits on the content line when the host's padding is at least that inset and otherwise that difference inside it. That tab's hover and focus paint reach into the host's padding by the same amount and never past its padding edge (`architecture:container-padding/INV13`). The TabList box and any `hasDivider` rail MUST stay on the content line, and the inner strip MUST NOT clip the first or last tab's hover and focus paint where it reaches into the host's padding. The first and last tab's label position, indicator position and width, and paint reach MUST equal those of the same TabList in a Toolbar's start slot. Under `edge="bleed"` the TabList box and its divider reach the host's padding edge (the full host inline padding, via the container var), and each edge stop's paint reaches it only when the host's inline padding is at most that stop's own inset (FR1). Scroll fades and scroll controls cap the strip's own edges. | `architecture:container-padding/DEC-1`, `INV13`; `component:TabList/DEC-3`, `DEC-6`                  | Accepted contract |
| FR8 | Each Tab and TabMenu trigger's inline padding, its selection indicator's inline inset, and its `outset` and `bleed` amount MUST follow that stop's own inline inset: the tab's internal inset, which the theme's padding on the base `tab` target sets for every tab, and a theme's `tab-menu` padding, or a state- or size-variant `tab` padding, sets for that stop only (`architecture:container-padding/DEC-2`). No public theme member or prop sets it, and the amount never reads a spacing token. FR1 and FR7 place an edge label and its indicator by its stop's own inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `architecture:container-padding/INV9`, `INV14`, `DEC-1`, `DEC-2`; `component:TabList/DEC-5`, `DEC-6` | Accepted contract |
| FR9 | `outset` geometry MUST equal `padded` geometry when the host publishes no inline inset, when `layout` is `fill`, and inside a toolbar, which aligns its own edge items. A nested TabList MUST NOT read an enclosing TabList's host inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `architecture:container-padding/INV11`; `component:TabList/DEC-3`                                    | Accepted contract |

FR7 gap: a Toolbar's start slot moves its edge item by the host's padding less
the toolbar's block padding rather than by the item's own inset, so a TabList
there and an `outset` TabList place their first tab differently.

### Allowed variation

- Layout, size, role, selected value, labels, tab content, and overflow mode may
  vary while each edge treatment keeps its meaning.
- The implementation may retain the current outer-box/inner-strip technique or
  replace it with equivalent geometry that satisfies FR1–FR2 and FR7–FR9.
- Under `outset`, the strip's scroll area may reach into the host's padding, no
  further than its padding edge, and pad back so the labels stay where FR7 puts
  them, or use another technique that leaves the edge tabs' paint unclipped.
- A host may be painted or bounded only where TabList's component-specific
  evidence proves the outer box, clipping, focus, and indicator behavior safe.

### Representative states

| State                                            | Required invariant                                                                                                                                                                                                                                                                                                                                       | Allowed variation                                                                                       |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Default/omitted                                  | Current TabList box, strip, and tab geometry are unchanged, except FR8's indicator inset under a theme `tab` or `tab-menu` padding.                                                                                                                                                                                                                      | Any current layout, role, or overflow mode.                                                             |
| Canonical `bleed`                                | Outer box consumes each host inset; edge content reaches the host line only when that inset is at least the edge stop's own inset.                                                                                                                                                                                                                       | Host inset smaller than, equal to, or larger than an edge stop's own inset; asymmetric insets; LTR/RTL. |
| Canonical `outset`                               | The first tab's label and indicator, and the last tab's when the tabs reach the strip's end, move outward by the smaller of that tab's own inset and the host inset; the TabList box and rail stay on the content line, and the strip does not clip the edge tabs' paint; the label sits on the content line when the host inset is at least that inset. | Host inset smaller than, equal to, or larger than an edge stop's own inset; asymmetric insets; LTR/RTL. |
| Host inset smaller than an edge stop's own inset | Under `outset` and `bleed`, that stop's paint stops at the host's padding edge and its label keeps the rest of its own inset.                                                                                                                                                                                                                            | Either logical edge independently.                                                                      |
| `outset` without a move                          | Geometry equals `padded`.                                                                                                                                                                                                                                                                                                                                | No published host inset; `layout="fill"`; a toolbar ancestor.                                           |
| `outset` beside other content                    | The TabList box spans the first label to the last; the edge tabs' paint reaches past it by the smaller of each tab's own inset and the host inset.                                                                                                                                                                                                       | A TabList that shares a row with other content, with at least that much space on each side.             |
| `outset` and a Toolbar's start slot              | The first and last tab's label position, indicator position and width, and paint reach equal those of the same TabList in a Toolbar's start slot.                                                                                                                                                                                                        | Card and Section hosts; LTR/RTL.                                                                        |
| Theme tab inset                                  | Edge content and each selected indicator follow the tab's own inset.                                                                                                                                                                                                                                                                                     | Any theme `paddingInline` on `tab` or `tab-menu`.                                                       |
| Divider                                          | Under `bleed`, the `hasDivider` rail spans the expanded outer inline width; under `outset`, it stays on the content line.                                                                                                                                                                                                                                | Fitting or overflowing strips.                                                                          |
| Legacy alias                                     | `isFullBleed={true}` matches canonical `bleed` geometry during the compatibility window.                                                                                                                                                                                                                                                                 | The canonical prop may also be present.                                                                 |
| Overflowing strip                                | Scroll access, edge fades, controls, and selected-tab reveal remain correct.                                                                                                                                                                                                                                                                             | Start/end overflow independently.                                                                       |
| Focused edge tab                                 | The focus ring remains visible and local to the tab.                                                                                                                                                                                                                                                                                                     | Keyboard or pointer focus.                                                                              |

### Transformation and precedence order

- **ORD1 — Public input.** Resolve explicit `edge`; otherwise map
  `isFullBleed={true}` to `bleed` during the compatibility window; otherwise use
  `padded`. `outset` with `layout="fill"` resolves to `padded`.
- **ORD2 — Host geometry.** Read the matching inherited logical host insets
  from the container's published padding, with missing values falling back to
  zero. Under `outset`, a toolbar ancestor sets
  them to zero.
- **ORD3 — Component geometry.** Resolve edge-tab insets from the inset each Tab
  and TabMenu trigger derives its padding from (FR8), cap each edge's move at the
  host inset, resolve focus/indicator allowances from TabList-owned sources, restore the
  non-overlapping portion of each content inset, and preserve interaction padding
  and owned affordances.

### Performance and resources

- **PR1 — CSS-first geometry.** The edge treatments MUST add no observer,
  listener, state, Effect, or render pass. Existing overflow measurement remains
  unchanged.

## Accessibility contract

- **AR1 — Interaction remains stable.** The `outset` and `bleed` treatments MUST
  NOT change the tab/nav pattern, accessible names, selected state, keyboard
  movement, tab stop, focus target, or controlled value behavior.
- **AR2 — Overflow remains reachable.** `outset` and `bleed` geometry MUST NOT
  clip or hide a focus ring, selected indicator, visible tab content, or an
  overflow control required to reach offscreen tabs. Under `outset`, an edge
  tab's focus ring stays one border width inside the host's padding edge, so a
  host that clips at that edge does not cut it; where the tab leaves less room,
  the ring moves inward, as far as inside the tab.
- **AR2 gap:** under `bleed`, a host that clips at its padding edge, such as a
  Card with its default padding, cuts an edge tab's focus ring.

## Design relationships

| Anatomy or state  | Design requirement                                                                                                                                                                       | Representation authority                             | Hierarchy role | Component contract    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------- | --------------------- |
| Outer TabList box | Under `bleed`, consumes the full inherited inline host inset, and its `hasDivider` rail spans that expanded width. Under `outset`, it and its rail stay on the content line.             | `component:TabList/DEC-1`; `component:TabList/DEC-3` | Supporting     | FR1–FR3, FR7          |
| Inner strip       | Restores `max(host inset - edge-stop inset, 0)`, with each edge stop's own inset, and owns scrolling/fades; under `outset`, it does not clip the edge tabs' paint in the host's padding. | `component:TabList/DEC-1`; `component:TabList/DEC-3` | Structural     | FR1–FR2, FR7          |
| Edge Tab          | Retains interaction padding and visible focus/selection treatment, and corrects by its own inset.                                                                                        | Tab composition                                      | Prominent      | FR1–FR2, FR8, AR1–AR2 |

## Family and system relationships

- `architecture:container-padding` owns host publication, the shared `edge`
  vocabulary, logical-edge semantics, and overlay reset.
- `architecture:public-component-api` and `spec:AST-002` own public API
  admission; `spec:AST-017/DEC-1` owns the breaking classification and migration
  evidence required when the released alias is removed.
- `component:List` uses the same `outset` and `bleed` amounts, which
  `architecture:container-padding/DEC-1` defines for every edge-compensation
  API.
- `spec:AST-017/FR28` owns the form of DEP-0019 and CLN-0031.
- TabList owns its specialized host, overflow, focus, and indicator projection.

## Verification map

| Contract         | Verification                                                                                                                                   | Representative states                                                                                                                                                                                                                                                                                                              | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                            | Audit section          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| FR1–FR4, FR7–FR9 | `TabList.test.tsx` and type/docs tests                                                                                                         | omitted, `outset`, `bleed`, legacy, both props, `layout="fill"`, a toolbar ancestor, and `hasDivider`                                                                                                                                                                                                                              | Alias drift, changed defaults, wrong precedence, a host inset read in a toolbar or fill strip, or lost divider span fails                                                                                                                                                                                                                                                                  | `audit:TabList/api`    |
| FR1–FR9, AR1–AR2 | Real-browser TabList geometry and interaction evidence: the `FullBleedGeometry` and `EdgeOutsetGeometry` story play functions in real Chromium | LTR/RTL; host inset smaller/equal/larger than an edge stop's own inset; a size-variant or `tab-menu` edge stop with its own inset; the same TabList in a Toolbar's start slot; asymmetric/zero inset; divider; fitting/overflowing; a wider theme tab inset; fill; toolbar; a TabList beside an action; selected/focused edge tabs | Wrong bounded movement, clipped focus/indicator/divider, inaccessible overflow, a first label off the content line or a box or rail that moves under `outset`, a first or last tab that differs from the same TabList in a Toolbar's start slot, the first or last tab's hover or focus paint clipped by the strip where it reaches into the container padding, or scroll regression fails | `audit:TabList/visual` |
| FR5 and docs     | `TabList.doc.mjs`, Storybook, `[breaking]` Changeset, `astryx upgrade` codemod tests, and `scripts/check-knowledge.mjs`                        | canonical examples, deprecated alias, and removal migration                                                                                                                                                                                                                                                                        | Missing migration guidance, wrong Changeset class, missing codemod rewrite, or stale canonical usage fails                                                                                                                                                                                                                                                                                 | `audit:TabList/docs`   |

## Decision log

### DEC-1 — TabList migrates from full-bleed wording to edge compensation

**Reference:** `component:TabList/DEC-1`

**Decider:** cixzhang, 2026-09-21

TabList's current mode consumes the full inherited inline host inset, keeps an
optional divider across that expanded width, and restores only the portion of
content inset not already supplied by edge-tab padding. The user-facing intent is
therefore edge compensation, not a promise that tab content itself reaches an
outer edge. DEC-2 sets the canonical spelling; `isFullBleed` remains a
compatibility alias until its `[breaking]` next-minor removal, with the required
codemod and release evidence.

### DEC-2 — TabList spells its mode with the shared edge vocabulary

**Reference:** `component:TabList/DEC-2`

**Decider:** cixzhang, 2026-10-16

`architecture:container-padding` names TabList's geometry `bleed`: paint reaches
the host's padding edge and content stays on the host content line, or at the
edge tab's own padding when the host inset is smaller. `edge="bleed"` is the
canonical spelling, so TabList and List share one prop name and one value set.

### DEC-3 — TabList admits `outset`

**Reference:** `component:TabList/DEC-3`

**Decider:** cixzhang, 2026-12-03 04:24:57 PT: "outset minus the inner padding"; 04:27:55 PT: "outset needs spec too"

A tab bar usually sits between a heading and content that share one content
line, and `padded` starts its first label one tab inset after that line. `outset`
moves the first tab's label and selected indicator, and the last tab's when the
tabs reach the strip's end, outward by that tab's own inset, capped at the host's padding edge, so the label sits on the
line when the host's padding is at least that inset; the TabList box and
divider stay on the line, the edge tabs' paint reaches into the host's padding,
and the strip's scroll area may reach into it as well, no further than its
padding edge (`architecture:container-padding/DEC-1`, `INV13`). Both edges move, as
List's rows do, so a scrolled strip's last label also reaches the end line; a
TabList that shares a row with other content leaves room for its edge tabs'
paint. It stays opt-in, because a theme whose resting tab paints a box, such as
a tray or a filled selected tab, aligns that box, not the label.

Rejected: `outset` as the omitted default; `outset` at the start edge only.

### DEC-4 — `isFullBleed` is deprecated in favour of `edge="bleed"`

**Reference:** `component:TabList/DEC-4`

**Decider:** cixzhang, 2026-12-03 04:17:39 PT: "We can deprecate isfullbleed"

`isFullBleed` is deprecated in the release that ships `edge`: its declaration
carries `@deprecated`, maintained docs teach `edge="bleed"`, and an
`astryx upgrade` codemod rewrites static usage (DEP-0019). It keeps FR1–FR2
geometry until CLN-0031 removes it in the next minor release. One name then
spells each geometry TabList supports, and every edge treatment reads from one
prop.

Rejected: `isFullBleed` as a permanent synonym of `edge="bleed"`, because two
spellings of one geometry split docs and review.

### DEC-5 — TabList owns its tab inset, and theme padding sets it

**Reference:** `component:TabList/DEC-5`

**Decider:** cixzhang, 2026-12-03 04:54:29 PT: "Hmm this setting seems bad"; 04:54:46 PT: "We should not have it in themes"; 04:55:28 PT: "The pattern should be that we set an internal only var on tab list side based on the passing, then passing adjustments on theme side should be expanded into the internal var"

TabList follows `architecture:container-padding/DEC-2`: each tab's inline inset
is an internal inset that the theme's padding on the base `tab` target sets for
every tab, and a theme's `tab-menu` padding, or a state- or size-variant `tab`
padding, sets for that stop only (FR8). Each edge stop's `outset` and `bleed`
amount reads its own inset, capped under
`architecture:container-padding/INV13`.

Rejected: a separate theme-authoring name for the per-side tab inset, because
the ordinary padding override already carries it.

### DEC-6 — `outset` clears the tab button's inset, as Toolbar does

**Reference:** `component:TabList/DEC-6`

**Decider:** `cixzhang`, `2026-12-03` 15:41 PT: "The inner padding to clear is the button's"; 15:43 PT: "the way the edge offset works for tablist should match closely with toolbar with tablist"; 15:44 PT: "get kenton's intended outcome and our own api requirements and avoid exposing new theme param"

The inset `outset` clears is the tab button's own inset. The first tab's label and selected indicator, and the last tab's when the tabs
reach the strip's end, sit on the container's content line while
the TabList box and divider rail stay on it, and the result equals the
same TabList in a Toolbar's start slot. TabList reaches that result through the
slot compensation Toolbar already uses, the edge-compensation marker and slot
inset, with the amount read from the tab's internal inset (FR7, FR8). `edge` is
`padded`, `outset`, or `bleed`, `isFullBleed` stays deprecated (DEP-0019), no
public theme member or prop is added, and no edge value moves paint past the
container's padding edge.

Rejected: moving the TabList box and divider with the edge tabs, because the
amount to clear is the tab button's, not the strip's; a TabList-only mechanism
beside Toolbar's slot compensation, because one geometry needs one mechanism.

## Open questions

None.

## Content boundary

This claim-scoped contract does not duplicate TabList's complete navigation,
selection, overflow, or theming contract, consumer examples, implementation
steps, or List/Button projections. Those remain with their named owners.
