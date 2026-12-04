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

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `edge?: 'padded' \| 'outset' \| 'outsetStart' \| 'outsetEnd' \| 'bleed'` (default `'padded'`) from the shared `edge` vocabulary; `isFullBleed` is a deprecated alias of `edge="bleed"` and is removed in the next minor release.                                                                                                                                                                                                                                                       |
| Behavior                | The outset values and `bleed` move first and last visible tab content toward the host content line, reaching it when the host inset is at least the edge-tab inset, while preserving tab interaction padding, focus-ring room, overflow controls, selection-indicator geometry, and the optional divider rail. `outset` keeps the TabList box and its rail on the content line, and `outsetStart` and `outsetEnd` do so at one edge; `bleed` expands them to the host's padding edges. |
| End-user impact         | A tab bar lines up with the heading above it and the content below it, its edge tabs remain fully interactive without clipped selection, overflow, or divider treatment, and content beside it stays clickable.                                                                                                                                                                                                                                                                        |
| Builder impact          | One `edge` value replaces hand-written edge alignment. Existing `isFullBleed` callsites keep working during the deprecation window and migrate mechanically to `edge="bleed"`.                                                                                                                                                                                                                                                                                                         |
| Compatibility/readiness | `edge` is additive and the omitted default is unchanged; removing the released legacy prop is a separately implemented breaking change in the next minor release.                                                                                                                                                                                                                                                                                                                      |
| Review checks           | Reject a behavior change disguised as a rename, `flush` or a per-edge `bleed` without overflow/indicator proof, a strip that takes presses beyond its edge tabs, or early removal of the legacy prop.                                                                                                                                                                                                                                                                                  |
| Governing rules         | `architecture:container-padding/INV9–INV11`; `spec:AST-002/DEC-1–DEC-2`; `spec:AST-017/DEC-1`.                                                                                                                                                                                                                                                                                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

TabList's edge treatments come from the shared `edge` vocabulary. `bleed`
consumes the full inherited host inset, moves visible edge-tab content toward the
surrounding content line, and retains Tab-owned interaction padding plus
TabList-owned divider, overflow, and indicator geometry. `outset` moves the same
edge-tab content toward the same line while the TabList box and its divider stay
on the content line: only the strip and the edge tabs' paint reach into the host
padding. `outsetStart` and `outsetEnd` apply `outset` at one logical edge, for a
TabList that shares a row with other content. In both, content reaches the host line only when that inset is at least
the edge tab's own inset. The released `isFullBleed` name is misleading because
the strip keeps a content line: it restores uncovered content inset after the
outer box expands, which `architecture:container-padding` names `bleed`.

## Compatibility and migration

- Released default preserved: `yes`; omission keeps current TabList geometry.
- Visual default: a theme that sets `paddingInline`, `paddingInlineStart` or
  `paddingInlineEnd` on `tab` or `tab-menu` also insets each selected indicator
  by that padding (FR8), a nonbreaking
  visual-default change under `spec:AST-017/FR3`. A theme sets `insetInline` on
  `tab-indicator` to choose another inset.
- Compatibility class: `edge` is additive while the released `isFullBleed` prop
  remains; removing that prop is a breaking change in the next minor release
  under `spec:AST-017/DEC-1`.
- Controlled/uncontrolled behavior: active-value control is unchanged.
- Migration decision: `component:TabList/DEC-1`; the outset values need no
  migration (`component:TabList/DEC-3`).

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

## Ownership boundary

**Owns**

- The TabList-wide `padded`, `outset`, `outsetStart`, `outsetEnd`, and `bleed`
  edge treatments and the compatibility alias.
- The relationship between the outer TabList box, inner strip padding, edge tabs,
  focus-ring room, overflow controls, and selection indicator.
- The inset each Tab and TabMenu trigger keeps and corrects by at the strip's
  edges.
- Which logical edges are supported by the public modes.

**Does not own / non-goals**

- Host padding publication, nesting, or overlay resets — owned by
  `architecture:container-padding`.
- Button or List edge projections.
- The `flush` value, or a per-edge `bleed`, without separate proof and owner
  approval.
- A toolbar's alignment of its own edge items, which the outset values defer to
  (FR9).
- A change to navigation/tab semantics, selection state, keyboard behavior, or
  overflow ownership.

## Public concepts

| Concept        | Closed values or states                                          | Meaning                                                                                                                                                                                                                                                                                                                                                                                               | Availability by variant/orientation/state                                                                      | Default            | Owner               | Stability  | Invalid-value behavior                       |
| -------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------- | ---------- | -------------------------------------------- |
| Edge treatment | omitted, `padded`, `outset`, `outsetStart`, `outsetEnd`, `bleed` | `bleed`: consume both inherited inline host insets and move edge-tab content toward the host lines while retaining local interaction and strip-owned geometry; `outset`: move edge-tab content toward the host lines while the TabList box and divider stay on the content line; `outsetStart`, `outsetEnd`: `outset` at that logical edge, `padded` at the other; `padded`: current default geometry | Navigation and tabs patterns across current layout/overflow states; the outset values equal `padded` under FR9 | omitted (`padded`) | `component:TabList` | accepted   | Other values are rejected by the public type |
| Legacy alias   | omitted, `false`, `true`                                         | Compatibility spelling for `padded` or `bleed`                                                                                                                                                                                                                                                                                                                                                        | Until the next minor release                                                                                   | omitted/`false`    | `component:TabList` | deprecated | `true` maps to `bleed`; explicit `edge` wins |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                                                                                        | Status                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------- |
| FR1 | The current opt-in MUST remain the `bleed` treatment: the outer TabList box consumes the full inherited inline host inset and any `hasDivider` rail spans that expanded width; the inner strip restores `max(host inset - edge-tab padding, 0)` at each logical edge. Visible edge-tab content reaches the host line only when the host inset is at least the tab padding; otherwise it moves toward that line without crossing the host boundary.                                                                                                                                                                                                                                                                                                                                              | Current source and `component:TabList/DEC-1`                                                 | Shipped behavior                          |
| FR2 | Compensation MUST preserve Tab interaction padding, focus-ring room, overflow detection and controls, scroll access, selection-indicator geometry, and the optional divider rail's expanded inline span.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source plus owner direction                                                          | Shipped behavior                          |
| FR3 | `edge?: 'padded' \| 'outset' \| 'outsetStart' \| 'outsetEnd' \| 'bleed'` MUST be the canonical API, with `bleed` selecting FR1–FR2 geometry, `outset` selecting FR7 geometry at both logical edges, `outsetStart` and `outsetEnd` selecting it at that edge with `padded` geometry at the other, and `padded` the omitted default, without changing any of them.                                                                                                                                                                                                                                                                                                                                                                                                                                | `architecture:container-padding/INV10`; `component:TabList/DEC-1`; `component:TabList/DEC-3` | Shipped behavior                          |
| FR4 | During the deprecation window, omitted `edge` plus `isFullBleed={true}` MUST produce the canonical `bleed` behavior. Explicit `edge` MUST remain authoritative when both props are supplied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Compatibility decision                                                                       | Shipped behavior                          |
| FR5 | `isFullBleed` MUST be removed in the next minor release only after maintained docs/examples use `edge`, both paths have compatibility evidence, and the removal includes a `[breaking]` Changeset. The `astryx upgrade` codemod that rewrites existing usage ships with the deprecation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `component:TabList/DEC-1`; `spec:AST-017/DEC-1`                                              | Accepted contract; implementation pending |
| FR6 | `flush` and a per-edge `bleed` MUST remain rejected until overflow, clipping, scroll-control, focus-ring, indicator, direction, and theme-padding evidence receives owner approval.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Shared edge vocabulary and TabList boundary                                                  | Accepted boundary                         |
| FR7 | Under `outset`, the TabList box and any `hasDivider` rail MUST stay on the content box, while the inner strip's box reaches past it at each logical edge by the smaller of the inherited inline host inset and the stops' inset (FR8), with no restored inset. Visible edge-tab content reaches the host line only when the host inset is at least the tab inset; otherwise it moves toward that line without crossing the host boundary. Nothing outside the edge tabs takes presses in the host padding, so content beside a TabList stays clickable. Scroll fades and scroll controls cap the strip's own edges. `outsetStart` and `outsetEnd` apply this geometry at that logical edge and `padded` geometry at the other, for a TabList that shares a row with content after or before it. | `architecture:container-padding` `outset`; `component:TabList/DEC-3`                         | Shipped behavior                          |
| FR8 | Each Tab and TabMenu trigger MUST derive its inline padding, its selection indicator's inline inset, and its edge correction from its start and end insets, which a theme's `paddingInline` (one value or two), `paddingInlineStart`, or `paddingInlineEnd` on `tab` or `tab-menu` sets. The same declarations on the base `tab` target also set the stops' inset, which TabList's edge geometry reads. The indicator then spans the label. FR1 places an edge label and its indicator by that tab's own insets. Under FR7, an edge stop whose own inset is smaller than the stops' inset moves back by the difference, so its label lands on the content line; one whose own inset is wider moves only as far as the stops' inset, so its label stays the difference inside the line.          | `architecture:container-padding/INV9`                                                        | Shipped behavior                          |
| FR9 | The outset values' geometry MUST equal `padded` geometry when the host publishes no inline inset, when `layout` is `fill`, and inside a toolbar, which aligns its own edge items. A nested TabList MUST NOT read an enclosing TabList's host inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `architecture:container-padding/INV11`; `component:TabList/DEC-3`                            | Shipped behavior                          |

### Allowed variation

- Layout, size, role, selected value, labels, tab content, and overflow mode may
  vary while each edge treatment keeps its meaning.
- The implementation may retain the current outer-box/inner-strip technique or
  replace it with equivalent geometry that satisfies FR1–FR2 and FR7–FR9.
- A host may be painted or bounded only where TabList's component-specific
  evidence proves the outer box, clipping, focus, and indicator behavior safe.

### Representative states

| State                         | Required invariant                                                                                                                    | Allowed variation                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Default/omitted               | Current TabList box, strip, and tab geometry are unchanged.                                                                           | Any current layout, role, or overflow mode.                                                     |
| Canonical `bleed`             | Outer box consumes each host inset; edge content reaches the host line only when that inset is at least the tab padding.              | Host inset smaller than, equal to, or larger than edge-tab padding; asymmetric insets; LTR/RTL. |
| Canonical `outset`            | The TabList box and rail stay on the content line; edge content reaches the host line only when that inset is at least the tab inset. | Host inset smaller than, equal to, or larger than edge-tab inset; asymmetric insets; LTR/RTL.   |
| `outsetStart`, `outsetEnd`    | The named edge follows canonical `outset`; the other edge equals `padded`.                                                            | Content after the tabs (`outsetStart`) or before them (`outsetEnd`) in the same row.            |
| Outset without a move         | Geometry equals `padded`.                                                                                                             | No published host inset; `layout="fill"`; a toolbar ancestor.                                   |
| Content beside an outset edge | The strip reaches past the TabList box only as far as the edge tab, so content past the edge tab's paint takes its own presses.       | A TabList that shares a row with other content.                                                 |
| Theme tab inset               | Edge content and each selected indicator follow the tab's own inset, within FR8's bound for a stop wider than the base `tab` padding. | Any theme `paddingInline`, `paddingInlineStart` or `paddingInlineEnd` on `tab` or `tab-menu`.   |
| Divider                       | Under `bleed`, the `hasDivider` rail spans the expanded outer inline width; under `outset`, it spans the content width.               | Fitting or overflowing strips.                                                                  |
| Legacy alias                  | `isFullBleed={true}` matches canonical `bleed` geometry during the compatibility window.                                              | The canonical prop may also be present.                                                         |
| Overflowing strip             | Scroll access, edge fades, controls, and selected-tab reveal remain correct.                                                          | Start/end overflow independently.                                                               |
| Focused edge tab              | The focus ring stays local to the tab; AR2 names where a host cuts it.                                                                | Keyboard or pointer focus.                                                                      |

### Transformation and precedence order

- **ORD1 — Public input.** Resolve explicit `edge`; otherwise map
  `isFullBleed={true}` to `bleed` during the compatibility window; otherwise use
  `padded`. An outset value with `layout="fill"` resolves to `padded`.
- **ORD2 — Host geometry.** Read the matching inherited logical host insets, with
  missing values falling back to zero. Under an outset value, a toolbar ancestor
  sets them to zero.
- **ORD3 — Component geometry.** Resolve edge-tab insets from Tab and TabMenu
  and focus/indicator allowances from TabList-owned sources, restore the
  non-overlapping portion of each content inset, and preserve interaction padding
  and owned affordances.

### Performance and resources

- **PR1 — CSS-first geometry.** The edge treatments MUST add no observer,
  listener, state, Effect, or render pass. Existing overflow measurement remains
  unchanged.

## Accessibility contract

- **AR1 — Interaction remains stable.** The outset and `bleed` treatments MUST
  NOT change the tab/nav pattern, accessible names, selected state, keyboard
  movement, tab stop, focus target, or controlled value behavior.
- **AR2 — Overflow remains reachable.** The outset and `bleed` geometry MUST
  NOT clip or hide a focus ring, selected indicator, visible tab content, or an
  overflow control required to reach offscreen tabs.
- **AR2 gap:** an edge tab keeps the standard focus ring, which draws outside
  the tab, so under an outset value or `bleed` a host that clips at its padding
  edge, such as a Card with its default padding, cuts that ring.

## Design relationships

| Anatomy or state  | Design requirement                                                                                                                                                          | Representation authority                             | Hierarchy role | Component contract    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------- | --------------------- |
| Outer TabList box | Under `bleed`, consumes the full inherited inline host inset, and its `hasDivider` rail spans that expanded width. Under `outset`, it and its rail stay on the content box. | `component:TabList/DEC-1`; `component:TabList/DEC-3` | Supporting     | FR1–FR3, FR7          |
| Inner strip       | Under `bleed`, restores `max(host inset - edge-tab inset, 0)`; owns scrolling/fades; under an outset value, its box reaches past the TabList box as far as the edge tab.    | Current TabList behavior                             | Structural     | FR1–FR2, FR7          |
| Edge Tab          | Retains interaction padding and visible focus/selection treatment, and corrects by its own inset.                                                                           | Tab composition                                      | Prominent      | FR1–FR2, FR8, AR1–AR2 |

## Family and system relationships

- `architecture:container-padding` owns host publication, the shared `edge`
  vocabulary, logical-edge semantics, and overlay reset.
- `architecture:public-component-api` and `spec:AST-002` own public API
  admission; `spec:AST-017/DEC-1` owns the breaking classification and migration
  evidence required when the released alias is removed.
- TabList owns its specialized host, overflow, focus, and indicator projection.

## Verification map

| Contract         | Verification                                                                                                                                                                | Representative states                                                                                                                                                                                                                                                                                              | Mutation or failure expectation                                                                                                                                           | Audit section          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| FR1–FR4, FR7–FR9 | `TabList.test.tsx` and type/docs tests                                                                                                                                      | omitted, `outset`, `outsetStart`, `outsetEnd`, `bleed`, legacy, both props, `layout="fill"`, a toolbar ancestor, and `hasDivider`                                                                                                                                                                                  | Alias drift, changed defaults, wrong precedence, a host inset read in a toolbar or fill strip, or lost divider span fails                                                 | `audit:TabList/api`    |
| FR1–FR9, AR1–AR2 | Real-browser TabList geometry and interaction evidence: the `FullBleedGeometry` and `EdgeOutsetGeometry` story play functions, which `story-play-guard` runs in required CI | LTR/RTL; host inset smaller/equal/larger than edge-tab inset; asymmetric/zero inset; divider; fitting/overflowing; a theme tab padding of one value, two values or side longhands; a narrower and a wider edge stop inset; fill; toolbar; an action after `outsetStart` and before `outsetEnd`; selected edge tabs | Wrong bounded movement, clipped focus/indicator/divider, inaccessible overflow, a strip that reaches past its edge tabs under an outset value, or scroll regression fails | `audit:TabList/visual` |
| FR5 and docs     | `TabList.doc.mjs`, Storybook, `[breaking]` Changeset, `astryx upgrade` codemod tests, and `scripts/check-knowledge.mjs`                                                     | canonical examples, deprecated alias, and removal migration                                                                                                                                                                                                                                                        | Missing migration guidance, wrong Changeset class, missing codemod rewrite, or stale canonical usage fails                                                                | `audit:TabList/docs`   |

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

**Decider:** `cixzhang`, `<pending>`

A tab bar usually sits between a heading and content that share one content
line, and `padded` starts its first label one tab inset after that line. `outset`
puts the label on the line while the TabList box and its divider stay on it, as
List's `outset` does for rows. Both edges move under `outset`, as List's rows
do, so a scrolled strip's last label also reaches the end line. `outsetStart`
and `outsetEnd` move one edge, for a TabList that shares a row with content
after or before it, so the tabs never reach over that content. It stays opt-in,
because a
theme whose resting tab paints a box, such as a tray or a filled selected tab,
aligns that box, not the label.

Rejected: `outset` as the omitted default; `outset` meaning the start edge only.

## Open questions

None.

## Content boundary

This claim-scoped contract does not duplicate TabList's complete navigation,
selection, overflow, or theming contract, consumer examples, implementation
steps, or List/Button projections. Those remain with their named owners.
