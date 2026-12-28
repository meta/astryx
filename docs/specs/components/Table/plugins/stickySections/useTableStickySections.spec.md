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
    architecture:container-padding,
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
| End-user impact         | People scrolling a long table keep its column names, and optionally its footer, in view, on a solid background that matches the card or the surface the Table sits on.                                                                                                           |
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
- The stuck sections' position, offsets and solid surface, and pinned header
  cells taking the header's background while the plugin is on.
- `Table/TableStickySectionsContext.ts`: the plugin's settings, which it
  provides through Table's render context to the header and footer sections.
- `Table/TableStickyHeaderContext.ts`: whether a header row sits inside a stuck
  Header section; there TableRow and TableHeaderCell inherit the section's
  background, so it reaches every header cell, grouped rows and pinned cells
  included.

**Does not own / non-goals**

- The plugin protocol, render mode and the Scroll region — owned by
  `component:Table`.
- Where the rows scroll — owned by `component:Table` FR36 and FR39.
- Pinned columns — owned by `module:Table/useTableStickyColumns`; a stuck
  header's pinned cells keep their inline place.
- An offset read from the page, an app bar or a toolbar: the caller passes it.
- The private scroll-host attribute a Card with a set height carries, and the
  sticky-edge styles TableHeader and TableFooter read from it — owned by
  `architecture:container-padding` (`privateAttributes/scrollHost.stylex.ts`).

## Public API and concepts

### Inputs

<!-- prettier-ignore -->
| Input | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `isHeaderSticky` | `boolean` | `true` | Whether the Header section sticks | none | convention: API conventions, `is<State>` booleans; `component:Table` FR38 |
| `isFooterSticky` | `boolean` | `false` | Whether a Footer section sticks | none | convention: API conventions, `is<State>` booleans; `component:Table` FR38 |
| `headerOffset` | `number` (px) | `0` | How far below the scroll container's block-start edge the header sticks, such as an app toolbar's height | none | owner-named (DEC-1); an exception to `architecture:public-component-api` INV2, which calls an edge distance an `inset`. Follows API conventions, numbers as pixels |
| `footerOffset` | `number` (px) | `0` | How far above the scroll container's block-end edge the footer sticks | none | as `headerOffset` |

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

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1  | With the plugin in `plugins` and `isHeaderSticky`, the Header section sticks to the block-start edge of the nearest scroll container around it, `headerOffset` pixels in; with `isFooterSticky`, a Footer section sticks to the block-end edge, `footerOffset` pixels in. The nearest scroll container is the page, a pane, or the Table's own Scroll region while it scrolls the rows (`component:Table` FR39). Native `position: sticky` places both; no script moves them. Every header row, group header rows (`component:Table` FR28) included, sticks as one section. Both stay inside the Table's box, so the header leaves view with the Table's last row and the footer with its first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| FR2  | It works in data mode and in a Table built from parts: Table's render context carries the settings to `component:TableHeader` and `component:TableFooter`, with no change to the `TablePlugin` type.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR3  | A stuck section has a solid background: the existing `--table-sticky-background` when it is set, otherwise the card background, and the system `Canvas` color under forced colors. `--table-sticky-background` takes a solid color, so a Table on a colored surface matches its stuck sections and its pinned columns (`module:Table/useTableStickyColumns` FR4). A theme restyles a stuck section with a `backgroundColor` on the public `table-header` and `table-footer` targets, which wins over `--table-sticky-background` for that section; with the plugin on, pinned header cells take the header's background, so one theme rule colors the whole header. It stacks above body rows and pinned body cells; pinned header and footer cells keep their inline place. The header draws its bottom divider, and the footer its top divider, on its own surface (`component:Table` FR14). The plugin adds no custom property and no backdrop filter, and leaves the Scroll region's edge fade as it is. A theme's `table-cell` background still paints the footer's cells, as it does without the plugin. Header cells and rows show the header's surface. Stuck header cells have no bottom border, so the rows touch and no row shows between them or below the header; the inset divider is drawn by the cells, the last row's end padding takes back the half border it gave up, and a header with n rows is n − 1 pixels shorter with the plugin than without it (a one-row header is as tall). Limit: at fractional display scaling, a sub-pixel line of the row color can show between header rows and between header cells. |
| FR4  | Inside a Card that scrolls itself (a Card with a set height, which marks itself as a scroll host), the header sticks at the Card's scroll edge, so no row shows above it, whether the Table is the Card's direct child or sits deeper: the header's block-start position is `headerOffset` less the Card's inherited block-start container padding, and the footer's block-end position is `footerOffset` less its block-end container padding (`architecture:container-padding`). While the Table's own Scroll region scrolls the rows, windowed or squeezed (`component:Table` FR19, FR39), the region sets both padding values to `0`, so the header sits at the region's edge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| FR5  | When focus moves to a body row or a control in it, it scrolls into view clear of a header or footer that is stuck, and of `headerOffset` or `footerOffset`, never under it. A section in its own place adds no scroll.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| FR6  | A sticky or fixed bar placed before the Table in the page paints under a stuck header unless it sets a `z-index`; the docs say so. Under `component:AppShell` with `height="auto"`, the app bar paints above a stuck header; set `headerOffset` to the app bar's height.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR7  | The plugin object changes when, and only when, its four settings change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR8  | While the plugin sticks a section and the Table's own Scroll region scrolls its columns but not its rows, the plugin sets that region's block-axis overflow to `clip` (`overflow: auto clip`), so the region is no scroll container on the block axis and the header and footer stick to the scroll area around the Table: the page or a pane. When the region scrolls the rows (`component:Table` FR39), both stick inside it. `module:ScrollableArea/useScrollableArea` is unchanged; only the Table's own region takes `clip`, and only with the plugin on. FR8 limit: WebKit and Firefox compute `overflow: auto clip` to `auto hidden` (CSS Overflow 3), which makes the region a scroll container on both axes, so there, while the columns scroll, the header and footer scroll with the rows instead of sticking. Chromium keeps the block axis clipped, so there the header and footer stick. A Table whose columns fit needs no `clip`, because its region already clips both axes. In those browsers, `isScrollable={false}` keeps a wide Table's header stuck to the page or pane (`component:Table` FR39).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR9  | In grid mode (`module:Table/TableAccessibility`), Page Up and Page Down move by the visible rows less the stuck header and footer, so the focused row never lands under them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR10 | The plugin composes with Table's other plugins without changing what they do: row and column windowing, pinned columns, column resize, grouped and expandable rows, tree data, infinite scroll, selection and filtering. Row windowing measures the rows the stuck sections leave visible (`component:Table` FR39).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Accessibility contract

- **AR1 — Sticking is visual only.** It changes no role, DOM order, reading
  order or focus order; stuck sections keep their native roles and header scope.
- **AR2 — Contrast.** Text in a stuck section keeps the contrast it has in
  place: the section's background is solid, and under forced colors it is the
  system `Canvas` color.

## Design relationships

| Anatomy or state      | Design requirement                                                                                                                     | Representation authority        | Module contract |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | --------------- |
| Stuck header / footer | A solid surface: `--table-sticky-background`, else the card background; restyled through the `table-header` and `table-footer` targets | Owner direction, current source | FR3             |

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
- `module:Table/TableAccessibility` subtracts the stuck sections from a page step (FR9).

## Verification map

| Contract           | Verification                                                                                         | Representative states                                                                                                                                                                                          | Failure                                                                                                                                                                                                                                                                                                                                             | Audit                  |
| ------------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| FR1, FR2, FR5, FR6 | `useTableStickySections.test.tsx`; `TableScrollContainer.a11y.browser.spec.ts` (Chromium and WebKit) | On a page; in a Stack; under an app toolbar with `headerOffset`; in an AppShell with `height="auto"` and `headerOffset` set to its bar; with a footer; data mode and parts; focus walk with `headerOffset: 48` | A header or footer that does not stick, sticks at the wrong offset, or covers a focused row or control, an offset set included; a section that sticks without the plugin                                                                                                                                                                            | `audit:Table/layout`   |
| FR3                | the same browser spec, plus forced-colors emulation                                                  | A muted Card and a translucent surface with `--table-sticky-background`; a themed `table-header` background with a pinned column                                                                               | A stuck section that is not solid, does not take `--table-sticky-background` or the theme's `table-header` background, a pinned header cell in a different color from the header, or a changed edge fade                                                                                                                                            | `audit:Table/layout`   |
| FR4                | the same browser spec                                                                                | A Table taller than a Card with a set height                                                                                                                                                                   | Rows visible above the stuck header                                                                                                                                                                                                                                                                                                                 | `audit:Table/layout`   |
| FR8                | the same browser spec, Chromium, WebKit and Firefox                                                  | Wide columns on a page and in a ScrollableArea, in Chromium, WebKit and Firefox; rows scrolling inside the Table                                                                                               | In WebKit and Firefox, a wide Table's header that sticks while the columns scroll, so the limit no longer holds; In Chromium, a header that does not stick to the page or the ScrollableArea while the columns scroll; in any browser, a header that does not stick inside a Table that scrolls its rows; a change to ScrollableArea's own overflow | `audit:Table/layout`   |
| FR9                | `tableAccessibilityGrid.test.tsx` key tests with the plugin                                          | Page Up and Page Down with a stuck header and footer                                                                                                                                                           | A page step that lands the focused row under a stuck section                                                                                                                                                                                                                                                                                        | `audit:Table/keyboard` |
| FR10               | browser and unit tests with each named plugin; stories: pinned columns, row windowing in a Stack     | Each plugin with the sticky plugin on                                                                                                                                                                          | A plugin whose behavior changes, or rows windowed against the full height under a stuck header                                                                                                                                                                                                                                                      | `audit:Table/layout`   |

## Decision log

### DEC-1 — Sticky sections are an opt-in plugin

**Reference:** `module:Table/useTableStickySections/DEC-1`
**Decider:** `cixzhang`, `2026-12-27`

Headers and footers stick only through this plugin, so a Table without it looks
and layers as before. The settings reach the sections through Table's render
context, which also serves a Table built from parts, with no new state, Effect,
custom property or plugin type. The stuck section is solid: the existing
`--table-sticky-background`, else the card background, so it costs no blur and
matches pinned columns; a theme restyles it through the public targets.

Rejected: every Table's header sticking by default, because it changes how
existing tables look and layer.

The options keep the names `headerOffset` and `footerOffset`, the owner's own, as an exception to the `inset` naming rule.

Rejected: a see-through, blurred surface by default, because of its rendering
cost.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent
plugin protocol, current audit results or implementation steps. It links to
their canonical owners.
