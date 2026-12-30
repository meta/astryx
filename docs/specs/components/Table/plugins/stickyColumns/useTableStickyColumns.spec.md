---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableStickyColumns
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Table/plugins/stickyColumns/useTableStickyColumns.test.tsx,
    packages/core/src/Table/__tests__/TableStickyDividers.a11y.browser.spec.ts,
    packages/core/src/Table/__tests__/TableScrollEdgeFade.a11y.chromium.spec.ts,
    packages/core/src/Table/__tests__/TableRowGlide.a11y.browser.spec.ts,
    packages/core/src/Table/TableRowParity.test.tsx,
    packages/core/src/Table/plugins/virtualization/useTableColumnsVirtualization.test.tsx,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:component-theming-surface,
    module:Table/useTableColumnResize,
    module:Table/useTableColumnsVirtualization,
  ]
---

# useTableStickyColumns module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `useTableStickyColumns<T>(config)` returns one `TablePlugin<T>`; `UseTableStickyColumnsConfig` takes optional `startKeys` and `endKeys` (column keys). `{}` is a valid configuration that pins nothing.                                                                                                                                                                                                            |
| Behavior                | In data mode, a contiguous start run (the first column through the last listed start key) and a contiguous end run (the first listed end key through the last column) stay at their inline edges while the other columns scroll. A key in both runs pins to the start.                                                                                                                                             |
| End-user impact         | People scrolling a wide table keep its identity or action columns in view. Pinned cells are opaque and keep their dividers. A pinned column casts a soft shadow only while columns are hidden behind it. Ordinary pinned body cells keep their row's stripe, hover or selection fill. Only heat cells painted by Lab's `useTableHeatmapColumns` keep their band instead (`component:Table` FR21).                  |
| Builder impact          | None; the record describes shipped behavior. A children-mode Table composes its own pinned cells: this hook pins no cell there and leaves the scroll region as with no plugin (FR8).                                                                                                                                                                                                                               |
| Compatibility/readiness | Released behavior recorded as current; no API, default, or DOM change. FR2 gap: offsets do not follow a column-resize drag. FR6 gap: in data mode, a configured key that names no column still turns off that edge's fade. FR3 gap: a caller's plugin that positions a pinned cell can unpin it. PR2 gaps: each commit of the hook's owner reads layout, and each scroll event reads the scroll region's geometry. |
| Review checks           | Reject a non-contiguous run, a new plugin-order case that unpins a pinned column, a transparent pinned cell, a shadow at an edge with nothing hidden behind it, a new layout read on scroll, or a pinned cell whose divider differs from its row's.                                                                                                                                                                |
| Governing rules         | `component:Table` FR3, FR9–FR11 (plugin protocol), FR14 (row dividers in pinned columns), FR31 (header groups over pinned runs); `architecture:react-component-runtime` INV18; `architecture:public-component-api`.                                                                                                                                                                                                |

This table is a review projection; the body below is authoritative.

## Intent

`useTableStickyColumns` keeps a run of columns at the start or end edge of a
data-mode Table while its other columns scroll on the inline axis. It owns the
pinned runs, their offsets, the pinned cell surface and divider, the
scroll-aware edge shadow, and their evidence. It does not change column order,
widths, roles, or focus order.

Consumer syntax and examples belong in `useTableStickyColumns.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: records shipped behavior; no public prop, default, DOM,
  or target changes.
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The public `useTableStickyColumns` hook and `UseTableStickyColumnsConfig`.
- Run resolution from `startKeys` and `endKeys`, cumulative pinned offsets, and
  the pinned runs it declares to Table for header groups (`component:Table`
  FR31) and column windowing.
- The pinned cell surface (opaque base, replayed row fill, stacking), the
  pinned cell's own row divider, the scroll-aware edge shadow, and turning off
  the scroll region's edge fade at a pinned edge.

**Does not own / non-goals**

- Aggregate plugin protocol, ordering, render mode, and the scroll region —
  owned by `component:Table`.
- Row divider width, style and colour — owned by `component:Table` FR14; this
  module draws the pinned cell's copy of it.
- Column widths and their resize — owned by `component:Table` FR13 and
  `module:Table/useTableColumnResize`.
- Column windowing — owned by `module:Table/useTableColumnsVirtualization`,
  which keeps pinned runs mounted.
- Pinning in children mode. A children-mode Table passes caller composition
  through (`component:Table` FR3), so its cells are the caller's.

## Public API and concepts

| Concept    | Closed values or states                                  | Meaning                                                                           | Default         | Owner                                | Stability |
| ---------- | -------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------- | ------------------------------------ | --------- |
| Start run  | Column keys, or absent                                   | The contiguous run from the first column through the last listed key.             | Absent: no run  | `module:Table/useTableStickyColumns` | Stable    |
| End run    | Column keys, or absent                                   | The contiguous run from the first listed key through the last column.             | Absent: no run  | `module:Table/useTableStickyColumns` | Stable    |
| Edge       | `start`, `end`                                           | The inline edge a pinned column sticks to; logical, so it mirrors in RTL.         | Derived per run | `module:Table/useTableStickyColumns` | Stable    |
| Edge state | Content hidden behind the edge, or none                  | Whether the edge shows its shadow.                                                | Derived         | `module:Table/useTableStickyColumns` | Internal  |
| Row type   | `T`, passed explicitly (`useTableStickyColumns<Row>(…)`) | TypeScript cannot infer `T` from the configuration; it defaults to a record type. | Record type     | Caller                               | Stable    |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Basis                                                                     | Review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------ |
| FR1 | The start run is every column from the first through the last column whose key is in `startKeys`, generated columns and unlisted columns before it included. The end run is every column from the first column whose key is in `endKeys` through the last. A column in both runs pins to the start. A key that names no column adds nothing; with no listed key present, that edge has no run. `{}` and empty lists pin nothing and leave every cell and the scroll region unchanged.                                                         | Current source and tests                                                  | Settled      |
| FR2 | A pinned header cell and body cell stick at their run's edge, offset by the sum of the widths before them in the run: the widths Table gives each column at its minimum width (pixel, proportional and width-less columns alike, `component:Table` FR13), plus the measured extra width of a windowed row-number column. FR2 gap: the offsets come from the column definitions, so after a column-resize drag (`module:Table/useTableColumnResize`) a pinned column's offset does not follow the dragged widths.                              | Current source and tests; `module:Table/useTableColumnResize` (relations) | Settled      |
| FR3 | A pinned column stays at its edge whatever order Table's own plugins are declared in, the column-resize plugin included: its header cell and its body cells stay in place over the scrolling content while the other columns scroll under them, layered as FR4 states. FR3 gap: a caller's plugin that writes its own positioning on a pinned cell can unpin that cell: a body cell in either plugin order, and a header cell when the caller's plugin comes after this one.                                                                  | Current source and tests                                                  | Settled      |
| FR4 | A pinned cell paints an opaque base (the card background) under its content, replays its row's current fill (stripe, hover or selection wash, `--table-row-overlay`) over that base, except when a pinned heat cell keeps its band as `component:Table` FR21 specifies, and stacks above the scrolling cells, a pinned header cell above a pinned body cell. With `Table.sticky` on, a pinned header cell paints the header's background, so a theme's `table-header` background covers it too.                                               | Current source and tests; `component:Table` FR21                          | Settled      |
| FR5 | A pinned cell draws its own row divider with the width, style and colour its row's divider has at rest, scrolled, mid-glide and under an open detail panel (`component:Table` FR14): the theme's tokens and an app's `tr`, `tbody` or `td` borders alike, including a border that changes after mount, under CSS state alone (`tr:hover`), or with a colour-mode or Theme switch.                                                                                                                                                             | `component:Table` FR14; current source and tests                          | Settled      |
| FR6 | Each pinned edge shows a soft shadow strip past the pinned run, toward the scrolling content, only while content is scrolled out of view behind that edge; the shadow mirrors in RTL and follows columns added without a resize. A pinned edge turns off the scroll region's edge fade on that edge (`spec:AST-025` FR22); the other edge fades as before. FR6 gap: in data mode, the fade turns off at a configured edge, not a resolved run, so a key that names no column (FR1) still turns off that edge's fade while nothing pins there. | Current source and tests                                                  | Settled      |
| FR7 | The plugin declares `rowModel: 'flat'`. Its plugin object changes when, and only when, the values of `startKeys` and `endKeys` change, so new array literals with the same keys re-render no row, and a key change pins or unpins a column's header and body cells together.                                                                                                                                                                                                                                                                  | Current source and tests; `component:Table` FR12                          | Settled      |
| FR8 | In children mode the hook pins no cell, because Table applies cell transforms only to the cells it renders (`component:Table` FR3). Its scroll-region transform also returns the region unchanged in children mode, so both edges fade as with no plugin and no pinned shadow appears, as Table's rule that a data-only capability is inert in children mode asks.                                                                                                                                                                            | `component:Table` FR3 and its Render mode concept                         | Settled      |

### Transformation and precedence order

- **ORD1 — Cells.** Table's earlier transforms → this module's pinning →
  later plugins' transforms. A pinned cell's offset wins over an offset in the
  cell's own `style`, and its pinned surface and shadow win over the cell's own
  `xstyle`. A caller's plugin that positions the cell can still unpin it (FR3
  gap).
- **ORD2 — Scroll region.** A ref an earlier plugin set on the scroll region is
  kept and called with this module's own; the merged ref stays the same while
  that inner ref does.

### Performance and resources

- **PR1 — Scroll does no React work.** Scrolling updates the edge shadows
  through CSS variables on the scroll region, from a passive listener; it
  renders nothing and reads no divider. Dividers are read after each commit,
  on a resize of the scroll region or its table, and for the rows a pointer or
  focus change touches, at most once per frame. Every divider read comes before
  any write, and a cell is written only when what it carries changes.
- **PR2 — Layout reads stay out of the commit.** A layout read follows
  `architecture:react-component-runtime` INV18. PR2 gap: after each commit of
  the hook's owner, the refresh measures the scroll region's scroll extent and
  position, so two commits in one frame lay out twice before the frame paints.
  PR2 gap: the scroll listener reads the scroll region's scroll extent and
  position on every scroll event, a read on a scroll path that INV18 rules
  out.

## Accessibility contract

- **AR1 — Pinning is visual only.** Pinning changes no role, DOM order,
  reading order, or focus order. The shadow and the replayed fill take no
  pointer events.

## Design relationships

| Anatomy or state | Design requirement                                                                                                                                                                           | Representation authority | Module contract |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | --------------- |
| Pinned cell      | An opaque cell with its divider. An ordinary body cell carries its row's fill; a body cell painted by Lab's `useTableHeatmapColumns` carries its band instead (FR4; `component:Table` FR21). | Current source and docs  | FR4, FR5        |
| Edge shadow      | A soft strip that marks hidden content behind a pinned edge only.                                                                                                                            | Current source and docs  | FR6             |

## Parent and system relationships

- `component:Table` owns the plugin protocol, render mode, the scroll region,
  row dividers (FR14) and header groups over pinned runs (FR31).
- `module:Table/useTableColumnResize` composes on the same header cell; FR3
  makes the pair order-independent, and FR2's gap is the open coupling.
- `module:Table/useTableColumnsVirtualization` keeps the pinned runs mounted
  and windows only the columns between them.

## Verification map

| Contract | Verification                                                                                                                                                                                                  | Representative states                                                                                                                                          | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `useTableStickyColumns.test.tsx` ("is a no-op with an empty config", "only pins configured columns", start and end pin cases)                                                                                 | Empty config; start run; end run; unlisted columns                                                                                                             | An offset on an unconfigured column, or any cell changed by `{}`, fails. Gap: no test pins a key listed in both runs, or a run with an unlisted column inside it.                                                                                                                                                                                                                                                           |
| FR2      | `useTableStickyColumns.test.tsx` cumulative-offset, width-less floor and windowed row-number cases                                                                                                            | Pixel, proportional and width-less mixes; a windowed row-number column                                                                                         | A gap or overlap between contiguous pinned columns fails. Gap: no test covers offsets after a column-resize drag (FR2 gap).                                                                                                                                                                                                                                                                                                 |
| FR3      | `useTableStickyColumns.test.tsx` "composition with the column-resize plugin" (both orders)                                                                                                                    | Resize declared first; sticky declared first                                                                                                                   | A pinned column that stops pinning under either order fails. Gap: the test asserts the header cell only.                                                                                                                                                                                                                                                                                                                    |
| FR4      | `TableRowParity.test.tsx` (a theme's row fill writes the `--table-row-overlay` a pinned cell replays)                                                                                                         | Striped and themed rows                                                                                                                                        | An ordinary pinned body cell without the row's fill fails. Gap: no test checks the opaque base or the stacking.                                                                                                                                                                                                                                                                                                             |
| FR5      | `TableStickyDividers.a11y.browser.spec.ts`; `TableRowGlide.a11y.browser.spec.ts` (pinned cells mid-glide)                                                                                                     | At rest and scrolled; an app's row and cell borders; `tr:hover`; mode and Theme switches; mid-glide                                                            | A pinned divider that differs from its row's fails. Gap: several divider cases skip WebKit.                                                                                                                                                                                                                                                                                                                                 |
| FR6      | `TableScrollEdgeFade.a11y.chromium.spec.ts` ("a pinned edge shows its own shadow and no fade"); `TableStickyDividers.a11y.browser.spec.ts` ("the end shadow follows columns added without a resize")          | Scrolled to each end and the middle; columns added                                                                                                             | A shadow with nothing hidden behind it, a missing shadow, or a fade at a pinned edge fails. Gap: no real-browser check of the shadow in RTL. Gap: no test covers a configured key that names no column (FR6 gap). Gap: the two tests check the end edge's shadow and a fade at a pinned start edge; no test checks the start edge's shadow or the fade at a pinned end edge. Gap: no pinned case scrolls to the inline end. |
| FR7      | `useTableStickyColumns.test.tsx` key-change cases; `useTableColumnsVirtualization.test.tsx` ("pins and unpins the header and body cells of a mounted column together")                                        | Same keys in new arrays; changed keys                                                                                                                          | A new plugin object for equal keys, or a header pinned without its body cells, fails.                                                                                                                                                                                                                                                                                                                                       |
| FR8      | `useTableStickyColumns.test.tsx` ("leaves the scroll wrapper untouched in children mode"); `TableScrollEdgeFade.a11y.chromium.spec.ts` ("in children mode, a configured sticky edge fades as with no plugin") | Unit: children-mode render context with start and end keys, beside a data-mode control; Chromium: children-mode Table with a start key, scrolled to the middle | A children-mode scroll wrapper that the hook changes, a start edge that does not fade in children mode, or a pinned cell there fails.                                                                                                                                                                                                                                                                                       |
| PR1, PR2 | `useTableStickyColumns.test.tsx` ("resolves the column widths for the pinned offsets once per render", "the scroll container attaches once")                                                                  | Many cells; repeated renders                                                                                                                                   | A width resolution per cell, or a re-attached scroll listener, fails. Gap: no check fails on a layout read inside a commit, or on a scroll event (PR2 gaps).                                                                                                                                                                                                                                                                |

## Decision log

None recorded. The record describes shipped behavior.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures/examples, parent aggregate
protocol or ordering, current audit results, implementation steps, or
family/design/system rules. It links to their canonical owners.
