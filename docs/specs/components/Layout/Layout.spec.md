---
schema_version: 3
template_version: 7
kind: component
id: component:Layout
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-30
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Layout/Layout.test.tsx,
    packages/core/src/Layout/LayoutSlots.test.tsx,
    packages/core/src/Layout/__tests__/childrenAsContent.test.tsx,
    packages/core/src/Layout/__tests__/contentWidth.test.tsx,
    packages/core/src/Layout/__tests__/LayoutContentWidthDefault.a11y.chromium.spec.ts,
    packages/core/src/Layout/__tests__/nestedPadding.test.tsx,
    packages/core/src/Layout/__tests__/LayoutAudit.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    .github/visual-baseline/manifest.json,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:layout-regions]
design_specs: []
architecture:
  [
    architecture:container-padding,
    architecture:component-theming-surface,
    architecture:public-component-api,
  ]
contributing: []
system_specs: [spec:AST-038]
---

# Layout component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | Five ReactNode slots (`header`, `start`, `content`, `end`, `footer`), `children` as content shorthand, `height`, `padding`, `contentWidth`, `defaultHasDividers`.                   |
| Behavior                | Layout arranges caller content in five named slots, fills or grows with its container, and sets the inset and content width its region components use.                              |
| End-user impact         | People see headers, side panels, content, and footers in stable positions that mirror in right-to-left, with content aligned to one readable width.                                 |
| Builder impact          | A theme styles one container's header, content region, or footer through the `container` state their roots reflect (DEC-2).                                                         |
| Compatibility/readiness | Additive: Card, Dialog, and BottomSheet name themselves to the Layout inside them (DEC-2); no prop, default, or style change. No implementation gap is open (Current-state impact). |
| Review checks           | Reject a target added to arbitrary slot content, an inherited parent Layout padding, a content scrollbar moved off the open edge, or overridable `data-height`.                     |
| Governing rules         | `family:layout-regions` FR1–FR12; `architecture:container-padding`; `architecture:component-theming-surface`; `architecture:public-component-api` INV5–INV8.                        |

This table is a review projection; the body below is authoritative.

## Intent

Layout is a general layout primitive that arranges five optional named slots —
header, logical-start panel, content, logical-end panel, and footer — within a
page or a bounded container. AppShell owns the page shell.

Consumer syntax and examples belong in `Layout.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes` — `height="fill"`, no padding override,
  no content width, divider defaults inherited.
- Compatibility class: additive; the header, content region, and footer
  reflect the container they sit in (DEC-2). No prop, default, or style change.
- Controlled/uncontrolled behavior: not applicable
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

None. A slot whose value is `false`, `true`, or `''` (such as
`isOpen && <LayoutHeader />` while `isOpen` is false) counts as absent, so
its neighbours take the outer inset on that side, and with `contentWidth` a
closed start or end slot gives the same FR6 composition as an omitted one
(FR1).

## Ownership boundary

**Owns**

- The Layout container, its `layout` target, and the five slot positions.
- Height, the Layout-edge inset, content width, and the header and footer
  divider default that its region components read.
- The container context, `LayoutContainerContext`, and the
  `LayoutContainerScope` client island Card provides it through: Card,
  Dialog, and BottomSheet name themselves through it, and LayoutHeader,
  LayoutContent, and LayoutFooter reflect the name as `container` (DEC-2).
- The aggregate consumer document and theming map for the `layout`,
  `layout-header`, `layout-panel`, `layout-content`, and `layout-footer`
  targets.

**Does not own / non-goals**

- The page shell, app-wide navigation, responsive shell substitution, skip
  link, or main landmark — owned by AppShell.
- Product meaning or content in any slot — owned by the caller.
- Region semantics, scrolling, insets, and dividers — owned by
  `component:LayoutHeader`, `component:LayoutContent`,
  `component:LayoutFooter`, and `component:LayoutPanel`.
- Resize interaction — owned by useResizable and ResizeHandle.

## Public concepts

| Concept           | Closed values or states                       | Meaning                                                                 | Availability by variant/orientation/state | Default             | Owner              | Stability | Invalid-value behavior              |
| ----------------- | --------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------- | ------------------- | ------------------ | --------- | ----------------------------------- |
| Slot topology     | `header`, `start`, `content`, `end`, `footer` | Positions caller content; an omitted slot renders nothing.              | Always                                    | all omitted         | `component:Layout` | Stable    | —                                   |
| Content shorthand | `children`                                    | Fills the content slot when `content` is omitted.                       | Always                                    | omitted             | `component:Layout` | Stable    | `content` wins when both are given. |
| Height            | `fill`, `auto`                                | Fill the container, or grow with content.                               | Always                                    | `fill`              | `component:Layout` | Stable    | Closed union; rejected by types.    |
| Layout-edge inset | spacing step; `0`                             | The inset regions apply at the Layout's outer edges; `0` is full bleed. | Always                                    | inherited or step 4 | `component:Layout` | Stable    | Closed union; rejected by types.    |
| Content width     | number (px); CSS length string                | Width of the aligned content in every slot.                             | Always                                    | none                | `component:Layout` | Stable    | —                                   |
| Divider default   | `true`, `false`, unset                        | Divider default for LayoutHeader and LayoutFooter children.             | Always                                    | inherited           | `component:Layout` | Stable    | —                                   |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: Layout
cites: [FR1, AR1, AR2, AV1, FR2, FR4, FR6, FR7, FR8, PR1]
outcome:
  role: generic
  name: unnamed
  reachable: never
  sequential: read-then-actions
parts:
  root: {}
  layout container: {}
  header: {}
  panel: {}
  content area: {}
  footer: {}
props:
  content: {type: content, doc: Content slot (center).}
  header: {type: content, doc: Header slot.}
  footer: {type: content, doc: Footer slot.}
  start: {type: content, doc: Logical-start slot (left in LTR).}
  end: {type: content, doc: Logical-end slot (right in LTR).}
  height:
    type: named(LayoutHeight:enum[fill,auto])
    default: fill
    doc: 'Height behavior: fill the container''s height or grow with content.'
  contentWidth:
    type: named(SizeValue:length)
    doc: Maximum width of the aligned content within each slot (header, content, footer, panels), centered when narrower than the available space.
  padding:
    type: named(SpacingStep:number-set[0,0.5,1,1.5,2,3,4,5,6,8,10])
    doc: Padding at the layout's outer edges using the spacing scale.
  children:
    type: content
    doc: 'Shorthand for the content slot: `<Layout>{main}</Layout>` is the same as `<Layout content={main} />`.'
  defaultHasDividers:
    type: boolean
    doc: Default divider visibility for LayoutHeader and LayoutFooter children.
availability:
  runtimes: [web, react-native/ios, react-native/android]
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| FR1 | Layout renders an outer `div` carrying the `layout` target, which reflects `height`, around an inner vertical stack: the header slot, a middle row holding the start slot, the content slot, and the end slot, then the footer slot. An omitted header, start, end, or footer slot renders nothing; a slot whose value is not renderable (`null`, `undefined`, a boolean, or `''`) is absent, so the neighbouring regions take the outer inset on that side (`family:layout-regions` FR3), while an element, fragment, or array counts as present even when it renders nothing; the middle row and the content slot's fill wrapper always render. `content` fills the content slot, and `children` fill it when `content` is omitted. Slot position adds no element, region component, or target to the caller's content. | Current source, docs, and tests; `family:layout-regions` FR1, FR3                              |
| FR2 | The outer `div` escapes the parent's published container padding on all four edges, and the inner stack publishes zero container padding before its regions publish their own. `fill` (the default) makes the Layout fill its container's height, including the escaped block padding; `auto` lets it grow with content, at least as tall as its container.                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests; `architecture:container-padding`                                     |
| FR3 | `padding` sets the inset that this Layout's own region components apply at its outer edges; `0` is full bleed. A nested Layout does not inherit a parent Layout's padding: without its own `padding`, its regions use the nearest padding container's padding (Card, Section, Dialog, Drawer, or BottomSheet), or spacing step 4. How each region applies and publishes that inset is owned by its record (`component:LayoutHeader`, `component:LayoutContent`, `component:LayoutFooter`, `component:LayoutPanel`).                                                                                                                                                                                                                                                                                                       | Current source, docs, and tests; `family:layout-regions` FR4; `architecture:container-padding` |
| FR4 | When the caller supplies LayoutHeader, LayoutContent, LayoutFooter, or LayoutPanel, that component carries its own `layout-header`, `layout-content`, `layout-footer`, or `layout-panel` target. LayoutPanel at logical start, end, or both is one Panel part and one `layout-panel` target.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source, docs, and tests; `family:layout-regions` FR11                                  |
| FR5 | `defaultHasDividers` sets the divider default for LayoutHeader and LayoutFooter descendants; an explicit `hasDivider` wins, and when unset a nested Layout keeps its parent's default within the same layer; the default stops at a Dialog, Drawer, BottomSheet, or other layer boundary (`spec:AST-038` FR7), and at an AppShell root (`component:AppShell` FR18). LayoutPanel does not read the default (`component:LayoutPanel` FR4).                                                                                                                                                                                                                                                                                                                                                                                  | Current source, docs, and tests                                                                |
| FR6 | With `contentWidth` and no panels, LayoutContent spans the middle area and aligns its direct children to the content width, so its scrollbar stays at the outer edge. With exactly one panel, the panel stays aligned while LayoutContent extends through the opposite open side; start and end mirror. With both panels, or a percentage (including percentage-bearing CSS math), intrinsic, or bare-variable width, the whole middle composition stays constrained; a length-valued variable uses `calc(var(...))`. Numbers are pixels. A nested Layout without `contentWidth` does not inherit its parent's.                                                                                                                                                                                                           | Current source, docs, and tests; `family:layout-regions` FR12                                  |
| FR7 | `ref`, DOM, data, ARIA, and event props, `xstyle`, `className`, and `style` reach or compose on the outer `div`; the reflected `data-height` replaces a caller's value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests; `architecture:public-component-api` INV5–INV8                        |
| FR8 | Layout owns the layout reset: one internal export, `layoutReset` (Core's `overlayPaddingReset` plus the values it leaves out), stops at the element it is applied to every layout custom property Layout, its region components, Section, and the container styles publish to descendants. It sets the published container padding to `0px` and the Layout insets and widths, flush values, Section padding propagation, and the container height cap to `initial`. A layout root applies it (`component:AppShell` FR18). It is internal, not theme API or a package export (`architecture:container-padding` INV1, `architecture:public-component-api` INV12). A surface outside Core that needs the same boundary keeps a mirror of its list under a parity test against it.                                            | `component:AppShell` FR18; `architecture:container-padding`                                    |

### Allowed variation

- **AV1 — Slot presence and content.** Any slot may be present or absent and
  hold any ReactNode; content does not become Layout anatomy by position.
- **AV2 — Region composition.** Callers choose which region components to
  supply; Layout does not insert them.

### Representative states

| State                  | Required invariant                                                                             | Allowed variation              |
| ---------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------ |
| Arbitrary content only | `layout` target on the root; slot content gains no target.                                     | Content and height.            |
| Composed regions       | Each supplied region carries its own target.                                                   | Which regions are supplied.    |
| One panel              | The panel aligns to the content width; content extends to the open side.                       | Start or end; mirrored in RTL. |
| Two panels             | The whole middle composition is constrained to the content width.                              | Panel widths.                  |
| Nested Layout          | No inherited Layout padding or content width; divider default inherited within the same layer. | Its own explicit values.       |

### Transformation and precedence order

- **ORD1 — Content slot.** `content` → `children`.
- **ORD2 — Inset.** This Layout's `padding` → the enclosing Card, Section,
  Dialog, Drawer, or BottomSheet padding → spacing step 4; a parent Layout's padding never applies.
- **ORD3 — Divider default.** A region's `hasDivider` → the nearest
  `defaultHasDividers` in the same layer → no divider.

### Performance and resources

- **PR1 — No external lifecycle.** Layout adds no listener, observer, timer,
  or measurement; content-width alignment is CSS-only.

## Accessibility contract

- **AR1 — No inferred landmarks.** Layout adds no role or name; landmark
  semantics come only from a region component's caller-supplied `role` and
  `label` (`family:layout-regions` FR8).
- **AR2 — Logical order.** Slots render in DOM order header, start, content,
  end, footer, and start and end follow writing direction
  (`family:layout-regions` FR2).

## Design relationships

| Anatomy or state | Design requirement                                     | Representation authority     | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------------ | ---------------------------- | -------------- | ------------------ |
| Layout container | Places caller content in five named slots.             | Current source, docs, family | Supporting     | FR1, FR2           |
| Header           | An optional caller-supplied LayoutHeader.              | Current source, docs, family | Supporting     | FR4, FR5           |
| Panel            | A caller-supplied LayoutPanel at logical start or end. | Current source, docs, family | Supporting     | FR4, FR5           |
| Content area     | An optional caller-supplied LayoutContent.             | Current source, docs, family | Prominent      | FR4, FR6           |
| Footer           | An optional caller-supplied LayoutFooter.              | Current source, docs, family | Supporting     | FR4, FR5           |

Slot position is topology, not anatomy.

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Layout container": {"target": "layout"},
  "Header": {"target": "layout-header"},
  "Panel": {"target": "layout-panel"},
  "Content area": {"target": "layout-content"},
  "Footer": {"target": "layout-footer"}
}
```

Panel stands for every LayoutPanel, at logical start, end, or both.

## Family and system relationships

- `family:layout-regions` owns region topology, logical direction, boundaries,
  scrolling, landmarks, and content-width scrollbar placement; FR1–FR6 and
  AR1–AR2 apply it.
- `architecture:container-padding` owns publication and escape of container
  inset; FR2 and FR3 apply it.
- `component:LayoutHeader`, `component:LayoutContent`, `component:LayoutFooter`,
  and `component:LayoutPanel` own each region's behavior.
- `architecture:component-theming-surface` owns anatomy and target mapping.
- `architecture:public-component-api` owns caller-input routing; FR7 applies
  it.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                        | Representative states                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                         | Audit section                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| FR1, ORD1, AV1      | `Layout.test.tsx` slot and content tests, including `reports a slot that renders nothing as empty`; `childrenAsContent.test.tsx`; `LayoutAudit.a11y.chromium.spec.ts` `closed-regions` receipts                                                                                                     | Every slot; omitted slots; `false`, `true`, and `''` slots; `content` and `children`                             | A missing slot, `children` beating `content`, or a `false`, `true`, or `''` slot reported as filled fails. Gap: the omitted-slot test checks only the content text, so a wrapper rendered for an omitted slot passes, and no test asserts that slot content gains no target or element. The closed-region geometry has audit receipts only: the browser spec runs only for a Layout audit pull request. | `audit:Layout/anatomy`       |
| FR2                 | `Layout.test.tsx` height-reflection tests; `LayoutAudit.a11y.chromium.spec.ts` escape-margin and zero-publication receipts                                                                                                                                                                          | `fill`, `auto`                                                                                                   | A lost `data-height` reflection fails. Gap: no always-run check covers the escape margins, the zero publication, or the fill and auto heights; the browser spec that measures the margins and the publication runs only for a Layout audit pull request, so they have audit receipts only.                                                                                                              | `audit:Layout/layout`        |
| FR3, ORD2           | `nestedPadding.test.tsx`                                                                                                                                                                                                                                                                            | Inside AppShell, Card, Section; nested full-bleed and padded Layouts; explicit nested padding                    | A nested Layout inheriting a parent Layout's padding, or losing the enclosing Card or Section padding or the default inset, fails. Gap: `Layout.test.tsx` padding tests assert only that rendering succeeds.                                                                                                                                                                                            | `audit:Layout/layout`        |
| FR4                 | `LayoutSlots.test.tsx` class tests; `themingTargets.test.ts`                                                                                                                                                                                                                                        | Each region component; start and end panels                                                                      | A lost region target fails.                                                                                                                                                                                                                                                                                                                                                                             | `audit:Layout/theming`       |
| FR5, ORD3           | `Layout.test.tsx` divider-default tests, including `a nested Layout without defaultHasDividers keeps its parent default` and `stops the default at a layer boundary`                                                                                                                                | Default true; unset; explicit `false`; nested Layout; inside a Dialog                                            | A header or footer that ignores the default, an explicit `hasDivider={false}` that loses, a nested Layout that loses its parent's default, or a default that crosses a layer boundary fails.                                                                                                                                                                                                            | `audit:Layout/layout`        |
| FR6                 | `contentWidth.test.tsx`; stable visual baseline `core-layout--content-width-scrollbar-placement`; `LayoutContentWidthDefault.a11y.chromium.spec.ts`, which fails when a Layout with no `contentWidth` caps its header or footer below the frame's width in a frame wider than the viewport          | No panels, start only, end only, both; zero padding; nested; no content width in a frame wider than the viewport | A no-panel content region that is not full width, a both-panel middle that is not constrained, or a nested Layout inheriting content width fails; a scrollbar moved off its content edge comes back changed for review. A closed start or end slot has audit receipts only (`LayoutAudit.a11y.chromium.spec.ts` `closed-regions`, run only for a Layout audit pull request).                            | `audit:Layout/layout`        |
| FR7                 | `Layout.test.tsx` ref, className, style, passthrough, event-handler, and owned-metadata tests                                                                                                                                                                                                       | Ref; caller inputs; event props; colliding `data-height`                                                         | A ref on another element, a dropped caller input or event handler, or a caller `data-height` that wins fails. Gap: no test pins the `xstyle` merge order.                                                                                                                                                                                                                                               | `audit:Layout/api`           |
| FR8                 | `layoutReset.test.tsx`, which fails when Layout or Section writes a layout custom property the reset does not stop, and reads each reset value back inside a padded Section; the docsite's `example-layout-root.test.ts`, which fails when the docsite example root's mirror differs from the reset | Every custom property Layout and Section write; a padded Section host                                            | A property written but not reset, a reset value an ancestor still overrides, or a docsite mirror that differs from the reset, fails.                                                                                                                                                                                                                                                                    | `audit:Layout/layout`        |
| AR1, AR2, PR1       | Source review                                                                                                                                                                                                                                                                                       | Every slot                                                                                                       | Gap: no automated check fails if Layout adds a role, reorders slots, or adds a listener or measurement.                                                                                                                                                                                                                                                                                                 | `audit:Layout/accessibility` |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                       | Consumer anatomy and current targets                                                                             | Missing, extra, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                           | `audit:Layout/theming`       |

## Decision log

### DEC-1 — AppShell owns the page shell; Layout owns five-slot arrangement

**Reference:** `component:Layout/DEC-1`
**Decider:** `cixzhang`, `2026-08-31`

AppShell is the page shell. Layout is the general layout primitive for arranging
the `header`, `start`, `content`, `end`, and `footer` slots within a page or
bounded container. Container-padding participation by Section, Table, Toolbar,
and Divider does not make those components Layout-owned anatomy.

### DEC-2 — Containers name themselves to the Layout inside them

**Reference:** `component:Layout/DEC-2`

Card, Dialog, and BottomSheet provide `LayoutContainerContext`, a
layer-scoped context in `Layout/LayoutContainerContext.ts`, with `card`,
`dialog`, or `bottom-sheet`. LayoutHeader, LayoutContent, and LayoutFooter
read it and reflect it as `data-container`, so a theme styles one
container's header, content region, or footer without another's
(`component:LayoutHeader` DEC-1, `component:LayoutContent` DEC-1,
`component:LayoutFooter` DEC-1). The context is layer-scoped, so a menu or
popover opened from inside a container starts with none.

Card provides it through `LayoutContainerScope`
(`Layout/LayoutContainerScope.tsx`), a client island that renders the
provider and adds no element. Card is a server-safe component with no client
directive, and a context provider is client-only, so Card renders the island
instead of the provider (`component:Card` PR1). Dialog and BottomSheet are
client components and provide the context directly.

A separate context is needed because the container is not Layout's to know:
Layout renders the same inside a card, a dialog, or a page, and only the
container knows what it is. `LayoutDividerContext` cannot carry it: Layout
provides that context itself, from its own divider default, so it shadows any
value a container sets above it. `LayoutSlotsContext` and `LayoutAreaContext`
are also provided by Layout, for slot and area facts.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, family region
rules, container-padding mechanics, resize interaction, implementation steps,
or system rules. It links to their owners.
