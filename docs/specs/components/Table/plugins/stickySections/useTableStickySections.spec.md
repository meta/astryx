---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableStickySections
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Table/plugins/stickySections/useTableStickySections.test.tsx,
    packages/core/src/Table/__tests__/TableScrollContainer.a11y.browser.spec.ts,
    apps/storybook/stories/TableScrollContainer.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [
    architecture:public-component-api,
    architecture:react-component-runtime,
    component:TableHeader,
    component:TableFooter,
    module:Table/useTableStickyColumns,
    spec:AST-025,
  ]
---

# useTableStickySections module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `useTableStickySections<T>(config?)` returns one `TablePlugin<T>`; `UseTableStickySectionsConfig` takes optional `isHeaderSticky`, `isFooterSticky`, `headerOffset` and `footerOffset`.                                                                                          |
| Behavior                | Through `plugins`, the Table's Header section sticks to the block-start edge, and a Footer section to the block-end edge, of the nearest scroll container around them, offset by the given pixels. Without the plugin, headers and footers never stick (`component:Table` FR38). |
| End-user impact         | People scrolling a long table keep its column names, and optionally its footer, in view. The stuck section is see-through with a blur, so it matches any surface, and solid where transparency is reduced or colors are forced.                                                  |
| Builder impact          | Opt-in: a Table without the plugin looks and layers as it did. A sticky or fixed bar placed before the Table needs a `z-index` while the plugin is on.                                                                                                                           |
| Compatibility/readiness | Additive (`[feat]`): a new plugin hook; no default or DOM change without it.                                                                                                                                                                                                     |
| Review checks           | Reject state, an Effect, a CSS custom property, or a change to the `TablePlugin` type for sticking; a stuck section without the solid fallback; a stuck header that shows rows above it in a Card with a set height.                                                             |
| Governing rules         | `component:Table` FR3, FR9–FR11 (plugin protocol), FR38; `spec:AST-025` FR10, FR11; `architecture:react-component-runtime` INV3a; `architecture:public-component-api` INV34, INV36.                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

`useTableStickySections` makes a Table's Header section, and optionally its
Footer section, stick to the nearest scroll container while the rows scroll. It
owns the sticking, its offsets, the stuck sections' surface and its fallback.
It changes no role, order or focus order, and adds no scrolling.

Consumer syntax and examples belong in `useTableStickySections.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: additive (`[feat]`); a Table without the plugin is unchanged.
- Migration decision: a sticky or fixed bar placed before the Table sets a `z-index` above the stuck header while the plugin is on.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The public `useTableStickySections` hook and `UseTableStickySectionsConfig`.
- Passing its settings to the Table's header and footer sections, in data mode
  and in a Table built from parts (`component:TableHeader`, `component:TableFooter`).
- The stuck sections' position, offsets, see-through blurred surface and its
  solid fallback.

**Does not own / non-goals**

- The plugin protocol, render mode and the Scroll region — owned by
  `component:Table`.
- Where the rows scroll — owned by `component:Table` FR36 and FR39.
- Pinned columns — owned by `module:Table/useTableStickyColumns`; a stuck
  header's pinned cells keep their inline place.
- An offset read from the page, an app bar or a toolbar: the caller passes it.

## Public API and concepts

### Inputs

<!-- prettier-ignore -->
| Input | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `isHeaderSticky` | `boolean` | `true` | Whether the Header section sticks | none | convention: API conventions, `is<State>` booleans; `component:Table` FR38 |
| `isFooterSticky` | `boolean` | `false` | Whether a Footer section sticks | none | convention: API conventions, `is<State>` booleans; `component:Table` FR38 |
| `headerOffset` | `number` (px) | `0` | How far below the scroll container's block-start edge the header sticks, such as an app toolbar's height | none | no precedent: no Core part takes a sticky offset. Follows API conventions, numbers as pixels |
| `footerOffset` | `number` (px) | `0` | How far above the scroll container's block-end edge the footer sticks | none | no precedent: as `headerOffset` |

Not listed: none; these are the whole configuration.

### Returns

| Member   | Type             | Meaning                            |
| -------- | ---------------- | ---------------------------------- |
| (plugin) | `TablePlugin<T>` | One plugin for `Table`'s `plugins` |

Effects: none. The plugin passes its settings through Table's render context to
the header and footer sections; it adds no state, observer or listener.

### Concepts

| Concept       | Closed values or states | Meaning                                                                                   | Default     | Owner                                 | Stability |
| ------------- | ----------------------- | ----------------------------------------------------------------------------------------- | ----------- | ------------------------------------- | --------- |
| Stuck section | header, footer          | A section that stays at its edge of the nearest scroll container while rows pass under it | header only | `module:Table/useTableStickySections` | Stable    |
| Row type      | `T`, passed explicitly  | TypeScript cannot infer `T` from the configuration                                        | Record type | Caller                                | Stable    |

## Behavioral contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1  | With the plugin in `plugins` and `isHeaderSticky`, the Header section sticks to the block-start edge of the nearest scroll container around it, `headerOffset` pixels in; with `isFooterSticky`, a Footer section sticks to the block-end edge, `footerOffset` pixels in. The nearest scroll container is the page, a pane, or the Table's own Scroll region while it scrolls the rows (`component:Table` FR39). Native `position: sticky` places both; no script moves them. Every header row, group header rows (`component:Table` FR28) included, sticks as one section. Both stay inside the Table's box, so the header leaves view with the Table's last row and the footer with its first.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| FR2  | It works in data mode and in a Table built from parts: Table's render context carries the settings to `component:TableHeader` and `component:TableFooter`, with no change to the `TablePlugin` type.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| FR3  | A stuck section is see-through with `backdrop-filter: blur(16px)` (and its `-webkit-` form), so it reads on any surface the Table sits on, a muted Card or a translucent surface included. The header's blur sits on each header cell, not on the section, because WebKit draws no backdrop filter on a table section; the footer's sits on the section and keeps its divider. Under `prefers-reduced-transparency: reduce` the stuck cells paint the card background, and under forced colors the system `Canvas` color. It stacks above body rows and pinned body cells; pinned header and footer cells keep their inline place and their own surface. The header draws its bottom divider, and the footer its top divider, on its own surface (`component:Table` FR14).                                                                                                                                                                                                                                                                                                                                              |
| FR4  | Inside a Card that scrolls itself (a Card with a set height), the header sticks at the container's scroll edge, so no row shows above it: the header's block-start position is `headerOffset` less the block-start bleed Table already reads, and the footer's block-end position is `footerOffset` less the block-end bleed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR5  | When focus moves to a body row or a control in it, it scrolls into view clear of a header or footer that is stuck, and of `headerOffset` or `footerOffset`, never under it. A section in its own place adds no scroll.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR6  | A sticky or fixed bar placed before the Table in the page paints under a stuck header unless it sets a `z-index`; the docs say so. Under `component:AppShell` with `height="auto"`, the app bar paints above a stuck header; set `headerOffset` to the app bar's height.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR7  | The plugin object changes when, and only when, its four settings change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR8  | While the plugin sticks a section and the Table's own Scroll region scrolls its columns but not its rows, the plugin sets that region's block-axis overflow to `clip` (`overflow: auto clip`), so the region is no scroll container on the block axis and the header and footer stick to the scroll area around the Table: the page or a pane. When the region scrolls the rows (`component:Table` FR39), both stick inside it. `module:ScrollableArea/useScrollableArea` is unchanged; only the Table's own region takes `clip`, and only with the plugin on. FR8 limit: WebKit and Firefox compute `overflow: auto clip` to `auto hidden` (CSS Overflow 3), which makes the region a scroll container on both axes, so there, while the columns scroll, the header and footer scroll with the rows instead of sticking (measured 2026-12-27: WebKit 26.5 and Firefox stay in flow; Chromium sticks). A Table whose columns fit needs no `clip`, because its region already clips both axes. In those browsers, `isScrollable={false}` keeps a wide Table's header stuck to the page or pane (`component:Table` FR39). |
| FR9  | In grid mode (`module:Table/useTableGrid`), Page Up and Page Down move by the visible rows less the stuck header and footer, so the focused row never lands under them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR10 | The plugin composes with Table's other plugins without changing what they do: row and column windowing, pinned columns, column resize, grouped and expandable rows, tree data, infinite scroll, selection and filtering. Row windowing measures the rows the stuck sections leave visible (`component:Table` FR39).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## Accessibility contract

- **AR1 — Sticking is visual only.** It changes no role, DOM order, reading
  order or focus order; stuck sections keep their native roles and header scope.
- **AR2 — Contrast.** Text in a stuck section keeps its contrast: the blur sits
  over the section's own surface, and the solid fallback applies where
  transparency is reduced or colors are forced.

## Design relationships

| Anatomy or state      | Design requirement                                                                          | Representation authority        | Module contract |
| --------------------- | ------------------------------------------------------------------------------------------- | ------------------------------- | --------------- |
| Stuck header / footer | See-through with a blur over any surface; solid under forced colors or reduced transparency | Owner direction, current source | FR3             |

## Parent and system relationships

- `component:Table` owns the plugin protocol, render mode, the Scroll region
  and where the rows scroll (FR36, FR39); FR38 states that sections stick only
  through this plugin.
- `component:TableHeader` and `component:TableFooter` read the settings from
  Table's render context.
- `module:Table/useTableStickyColumns` pins cells on the inline axis; a stuck
  header's pinned cells keep their place.
- `module:ScrollableArea/useScrollableArea` is unchanged; only the Table's
  own region takes block-axis `clip` while the plugin is on (FR8).
- `module:Table/useTableGrid` subtracts the stuck sections from a page step
  (FR9).

## Verification map

| Contract           | Verification                                                                                         | Representative states                                                                                                                                                                                          | Failure                                                                                                                                                                                                                            | Audit                  |
| ------------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| FR1, FR2, FR5, FR6 | `useTableStickySections.test.tsx`; `TableScrollContainer.a11y.browser.spec.ts` (Chromium and WebKit) | On a page; in a Stack; under an app toolbar with `headerOffset`; in an AppShell with `height="auto"` and `headerOffset` set to its bar; with a footer; data mode and parts; focus walk with `headerOffset: 48` | A header or footer that does not stick, sticks at the wrong offset, or covers a focused row or control, an offset set included; a section that sticks without the plugin                                                           | `audit:Table/layout`   |
| FR3                | the same browser spec, plus forced-colors and reduced-transparency emulation                         | A muted Card; a translucent surface; pinned columns                                                                                                                                                            | A stuck section without the blur, without the solid fallback, or with a pinned cell drawn under it                                                                                                                                 | `audit:Table/layout`   |
| FR4                | the same browser spec                                                                                | A Table taller than a Card with a set height                                                                                                                                                                   | Rows visible above the stuck header                                                                                                                                                                                                | `audit:Table/layout`   |
| FR8                | the same browser spec, Chromium, WebKit and Firefox                                                  | Wide columns on a page; wide columns in a ScrollableArea; rows scrolling inside the Table                                                                                                                      | In Chromium, a header that does not stick to the page or the ScrollableArea while the columns scroll; in any browser, a header that does not stick inside a Table that scrolls its rows; a change to ScrollableArea's own overflow | `audit:Table/layout`   |
| FR9                | `useTableGrid` key tests with the plugin                                                             | Page Up and Page Down with a stuck header and footer                                                                                                                                                           | A page step that lands the focused row under a stuck section                                                                                                                                                                       | `audit:Table/keyboard` |
| FR10               | browser and unit tests with each named plugin; stories: pinned columns, row windowing in a Stack     | Each plugin with the sticky plugin on                                                                                                                                                                          | A plugin whose behavior changes, or rows windowed against the full height under a stuck header                                                                                                                                     | `audit:Table/layout`   |

## Decision log

### DEC-1 — Sticky sections are an opt-in plugin

**Reference:** `module:Table/useTableStickySections/DEC-1`
**Decider:** `cixzhang`, `2026-12-27`

Headers and footers stick only through this plugin, so a Table without it looks
and layers as before. The settings reach the sections through Table's render
context, which also serves a Table built from parts, with no new state, Effect,
custom property or plugin type. The stuck section is see-through with a blur so
it matches any surface.

Rejected: every Table's header sticking by default, because it changes how
existing tables look and layer.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent
plugin protocol, current audit results or implementation steps. It links to
their canonical owners.
