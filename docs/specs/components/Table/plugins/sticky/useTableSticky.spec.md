---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableSticky
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Table/plugins/sticky/useTableSticky.test.tsx,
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

# useTableSticky module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `useTableSticky(config?)` returns an opaque `TableStickyCapability` for `Table.sticky`; `UseTableStickyConfig` takes optional `isHeaderSticky`, `isFooterSticky`, `headerOffset` and `footerOffset`. Table renders the stuck sections.                                                                                                      |
| Behavior                | With the capability in `Table.sticky`, the Table's Header section sticks to the block-start edge, and a Footer section to the block-end edge, of the nearest scroll container around them, offset by the given pixels, and rows brought into view stay clear of them. Without it, headers and footers never stick (`component:Table` FR38). |
| End-user impact         | People scrolling a long table keep its column names, and optionally its footer, in view, on a solid background that matches the card or the surface the Table sits on.                                                                                                                                                                      |
| Builder impact          | Opt-in through `Table.sticky`: a Table without it loads no sticky code and looks and layers as before. A sticky or fixed bar placed before the Table needs a `z-index` while sticky is on.                                                                                                                                                  |
| Compatibility/readiness | Additive (`[feat]`): a new capability hook and an optional `Table.sticky` prop; nothing changes without them.                                                                                                                                                                                                                               |
| Review checks           | Reject state, an Effect, a public custom property, or sticky code loaded by a Table without `sticky`; a stuck section without the solid fallback; a stuck header that shows rows above it in a Card with a set height.                                                                                                                      |
| Governing rules         | `component:Table` FR38; `spec:AST-025` FR10, FR11; `architecture:react-component-runtime` INV3a; `architecture:public-component-api` INV34, INV36.                                                                                                                                                                                          |

This table is a review projection; the body below is authoritative.

## Intent

`useTableSticky` returns the capability that makes a Table's Header section,
and optionally its Footer section, stick to the nearest scroll container while
the rows scroll, through `Table.sticky`. It owns the sticking, its offsets, the
stuck sections' surface, and keeping rows clear of them. It changes no role,
order or focus order, and adds no scrolling.

Consumer syntax and examples belong in `useTableSticky.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: additive (`[feat]`); a Table without `sticky` is unchanged.
- Migration decision: a sticky or fixed bar placed before the Table sets a `z-index` above the stuck header while sticky is on.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The public `useTableSticky` hook, `UseTableStickyConfig` and `TableStickyCapability`.
- Passing its settings to the Table's header and footer sections, in data mode
  and in a Table built from parts (`component:TableHeader`, `component:TableFooter`).
- The stuck sections' position, offsets and solid surface, and pinned header
  cells taking the header's background while sticky is on.
- The body rows' scroll margins and the size observer that keeps them right.
- `Table/tableStickyCapability.ts`: the capability's private key and the
  reader Table uses to compose it.
- `Table/TableStickySectionsContext.ts`: the capability's settings, which Table
  provides through its render context to the header, footer and body rows.
- `Table/TableStickyHeaderContext.ts`: whether a header row sits inside a stuck
  Header section; there TableRow and TableHeaderCell inherit the section's
  background, so it reaches every header cell, grouped rows and pinned cells
  included.

**Does not own / non-goals**

- The `sticky` prop, render mode and the Scroll region — owned by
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

| Member       | Type                    | Meaning                            |
| ------------ | ----------------------- | ---------------------------------- |
| (capability) | `TableStickyCapability` | An opaque value for `Table.sticky` |

Effects: a size observer on the header and footer, attached through a ref
callback, that writes the body rows' scroll margins as private custom
properties; removed when the sections detach.

### Concepts

| Concept       | Closed values or states | Meaning                                                                                   | Default     | Owner                         | Stability |
| ------------- | ----------------------- | ----------------------------------------------------------------------------------------- | ----------- | ----------------------------- | --------- |
| Stuck section | header, footer          | A section that stays at its edge of the nearest scroll container while rows pass under it | header only | `module:Table/useTableSticky` | Stable    |

## Behavioral contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1  | With the capability in `Table.sticky` and `isHeaderSticky`, the Header section sticks to the block-start edge of the nearest scroll container around it, `headerOffset` pixels in; with `isFooterSticky`, a Footer section sticks to the block-end edge, `footerOffset` pixels in. The nearest scroll container is the page, a pane, or the Table's own Scroll region while it scrolls the rows (`component:Table` FR39). Native `position: sticky` places both; no script moves them. Every header row, group header rows (`component:Table` FR28) included, sticks as one section. Both stay inside the Table's box, so the header leaves view with the Table's last row and the footer with its first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR2  | It works in data mode and in a Table built from parts: Table passes the capability's settings to `component:TableHeader` and `component:TableFooter` through its render context.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| FR3  | A stuck section has a solid background: the existing `--table-sticky-background` when it is set, otherwise the card background, and the system `Canvas` color under forced colors. `--table-sticky-background` takes a solid color, so a Table on a colored surface matches its stuck sections and its pinned columns (`module:Table/useTableStickyColumns` FR4). A theme restyles a stuck section with a `backgroundColor` on the public `table-header` and `table-footer` targets, which wins over `--table-sticky-background` for that section; with sticky on, pinned header cells take the header's background, so one theme rule colors the whole header. It stacks above body rows and pinned body cells; pinned header and footer cells keep their inline place. The header draws its bottom divider, and the footer its top divider, on its own surface (`component:Table` FR14). The capability adds no public custom property and no backdrop filter, and leaves the Scroll region's edge fade as it is. A theme's `table-cell` background still paints the footer's cells, as it does without sticky. Header cells and rows show the header's surface. Stuck header cells have no bottom border, so the rows touch and no row shows between them or below the header; the inset divider is drawn by the cells, the last row's end padding takes back the half border it gave up, and a header with n rows is n − 1 pixels shorter with sticky than without it (a one-row header is as tall). Limit: at fractional display scaling, a sub-pixel line of the row color can show between header rows and between header cells. |
| FR4  | Inside a Card that scrolls itself (a Card with a set height, which marks itself as a scroll host), the header sticks at the Card's scroll edge, so no row shows above it, whether the Table is the Card's direct child or sits deeper: the header's block-start position is `headerOffset` less the Card's inherited block-start container padding, and the footer's block-end position is `footerOffset` less its block-end container padding (`architecture:container-padding`). While the Table's own Scroll region scrolls the rows, windowed or squeezed (`component:Table` FR19, FR39), the region sets both padding values to `0`, so the header sits at the region's edge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR5  | A body row brought into view, by focus, by `scrollIntoView` or by a `#link` to it, lands clear of a stuck header and footer and their offsets: each body row carries a block-start scroll margin of the header's height plus `headerOffset`, and, when the footer sticks, a block-end scroll margin of the footer's height plus `footerOffset`, which follows the header's and footer's height when it changes, with no Effect and no public custom property. The height is the section's layout size, so a transform or a zoom around the Table, such as a dialog's entrance, does not change what the row clears. Before the header is measured, as on a server-rendered page opened at a `#link`, a one-row header's height for the density stands in. Focus on a control in a row also scrolls clear of a stuck section. FR5 limit: a `#link` or `scrollIntoView` to an element inside a row is not kept clear; and while a section stays in flow (FR8's limit), the margin still applies, so a row brought into view keeps a gap the size of the header.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR6  | A sticky or fixed bar placed before the Table in the page paints under a stuck header unless it sets a `z-index`; the docs say so. Under `component:AppShell` with `height="auto"`, the app bar paints above a stuck header; set `headerOffset` to the app bar's height.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR7  | The capability object changes when, and only when, its four settings change. A Table keeps its rows mounted, with their state and focus, when `sticky` comes or goes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| FR8  | While a section sticks and the Table's own Scroll region scrolls its columns but not its rows, Table sets that region's block-axis overflow to `clip` (`overflow: auto clip`). In Chrome 156 and later the region is then no scroll container on the block axis, and the header and footer stick to the scroll area around the Table: the page or a pane. When the region scrolls the rows (`component:Table` FR39), both stick inside it. Table asks for the `clip` through `isFittingBlockClipped`, a package-internal option of `useScrollableAreaInternal` (`module:ScrollableArea/useScrollableArea`); only the Table's own region takes `clip`, and only with sticky on. FR8 limit: Safari and Firefox compute `overflow: auto clip` to `auto hidden`, which makes the region a scroll container on both axes, so there, while the columns scroll, the header and footer scroll with the rows instead of sticking. A Table whose columns fit needs no `clip`, because its region already clips both axes. In those browsers, `isScrollable={false}` keeps a wide Table's header stuck to the page or pane (`component:Table` FR39).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR9  | In grid mode (`module:Table/TableAccessibility`), Page Up and Page Down move by the visible rows less the stuck header and footer, so the focused row never lands under them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR10 | The capability composes with Table's plugins and `Table.virtualization` without changing what they do: row and column windowing, pinned columns, column resize, grouped and expandable rows, tree data, infinite scroll, selection and filtering. Row windowing measures the rows the stuck sections leave visible (`component:Table` FR39).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

### Performance and resources

- **PR1 — No cost without opt-in.** A Table without `sticky` loads none of the
  capability's code: the stuck-section styles, the scroll margins and the size
  observer come only with `useTableSticky`.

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

- `component:Table` owns the `sticky` prop, render mode, the Scroll region
  and where the rows scroll (FR36, FR39); FR38 states that sections stick only
  through `Table.sticky`.
- `component:TableHeader`, `component:TableFooter` and `component:TableRow`
  read the settings from Table's render context.
- `module:ScrollableArea/useScrollableArea` owns the Table's Scroll region. The
  Table passes two package-internal options through `useScrollableAreaInternal`,
  and no other component passes them: `isBlockOverscrollAllowed`, always, so that
  the region contains overscroll only on the inline axis and hands block
  scrolling on at its block ends (`component:Table` Accessibility contract); and
  `isFittingBlockClipped`, while a section sticks (FR8).
- `module:Table/TableAccessibility` subtracts the stuck sections from a page step (FR9).

## Verification map

| Contract           | Verification                                                                                    | Representative states                                                                                                                                                                                                                                                                                                                                                          | Failure                                                                                                                                                                                                                                                                                                                                                     | Audit                  |
| ------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| FR1, FR2, FR5, FR6 | `useTableSticky.test.tsx`; `TableScrollContainer.a11y.browser.spec.ts` (Chromium and WebKit)    | On a page; in a Stack; under an app toolbar with `headerOffset`; in an AppShell with `height="auto"` and `headerOffset` set to its bar; with a footer; data mode and parts; focus walk with `headerOffset: 48`; focus, `scrollIntoView` and a `#link` to a row, scrolling from above and from below, with `headerOffset` and `footerOffset` set; a header whose height changes | A header or footer that does not stick, sticks at the wrong offset, or covers a focused row or control, an offset set included; a row that lands under a stuck header or footer, offsets included; a section that sticks without `sticky`                                                                                                                   | `audit:Table/layout`   |
| FR3                | the same browser spec, plus forced-colors emulation                                             | A muted Card and a translucent surface with `--table-sticky-background`; a themed `table-header` background with a pinned column                                                                                                                                                                                                                                               | A stuck section that is not solid, does not take `--table-sticky-background` or the theme's `table-header` background, a pinned header cell in a different color from the header, or a changed edge fade                                                                                                                                                    | `audit:Table/layout`   |
| FR4                | the same browser spec                                                                           | A Table taller than a Card with a set height                                                                                                                                                                                                                                                                                                                                   | Rows visible above the stuck header                                                                                                                                                                                                                                                                                                                         | `audit:Table/layout`   |
| FR7                | `useTableSticky.test.tsx`                                                                       | The same and changed settings; `sticky` set and cleared while a control in a row holds text and focus                                                                                                                                                                                                                                                                          | A new capability for the same settings, or a row that mounts again, losing its state or focus                                                                                                                                                                                                                                                               | `audit:Table/layout`   |
| FR8                | the same browser spec, which reads whether the browser keeps `clip` beside `auto`               | Wide columns on a page and in a ScrollableArea, with `clip` kept and not kept; rows scrolling inside the Table                                                                                                                                                                                                                                                                 | Where `clip` is not kept, a wide Table's header that sticks while the columns scroll, so the limit no longer holds; where it is kept, a header that does not stick to the page or the ScrollableArea while the columns scroll; in any browser, a header that does not stick inside a Table that scrolls its rows; a change to ScrollableArea's own overflow | `audit:Table/layout`   |
| FR9                | `TableScrollContainer.a11y.browser.spec.ts`                                                     | Page Down with a stuck header                                                                                                                                                                                                                                                                                                                                                  | A page step that lands the focused row under a stuck section                                                                                                                                                                                                                                                                                                | `audit:Table/keyboard` |
| FR10               | browser and unit tests with each named plugin; stories: pinned columns, row windowing in a Card | Each plugin with `sticky` on; with `useTableStickyColumns`; two and three header rows from column header groups, with a pinned column that splits a group, a themed header, and rows and columns windowed                                                                                                                                                                      | A plugin whose behavior changes, or rows windowed against the full height under a stuck header; a group header row that does not stick with the others, a row that shows through a group, filler or spacer cell, or a group or filler cell in a different color from the header                                                                             | `audit:Table/layout`   |
| PR1                | a bundle check that a Table page without `sticky` carries none of its code                      | A Table page without `sticky`                                                                                                                                                                                                                                                                                                                                                  | Any of the capability's styles or code in that page's bundle                                                                                                                                                                                                                                                                                                | `audit:Table/layout`   |

## Decision log

### DEC-1 — Sticky sections are an opt-in Table capability

**Reference:** `module:Table/useTableSticky/DEC-1`
**Decider:** `cixzhang`, `2026-12-28`

Headers and footers stick only through `Table.sticky`, which takes the
capability `useTableSticky` returns, as `Table.virtualization` takes a
virtualization capability, so a Table that does not use it loads no sticky code
and looks and layers as before. The settings reach the sections through Table's
render context, which also serves a Table built from parts, with no new state,
Effect or public custom property. Rows brought into view stay clear of the stuck
sections through a scroll margin on body rows. The stuck section is solid: the
existing `--table-sticky-background`, else the card background, so it costs no
blur and matches pinned columns; a theme restyles it through the public targets.
The options keep the names `headerOffset` and `footerOffset`, the owner's own,
as an exception to the `inset` naming rule.

Rejected: every Table's header sticking by default, because it changes how
existing tables look and layer. Rejected: a plugin in `plugins`, because a Table
that does not use sticky sections should not load their code. Rejected: a
see-through, blurred surface by default, because of its rendering cost.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent
Table contract, current audit results or implementation steps. It links to
their canonical owners.
