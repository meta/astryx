---
schema_version: 3
template_version: 7
kind: component
id: component:Table
authority: current
archive_reason: null
superseded_by: null
approved_by: humbertovirtudes
approved_at: 2026-11-03
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    apps/storybook/stories/Table.stories.tsx,
    packages/core/src/Table/Table.test.tsx,
    packages/core/src/Table/TableHeaderCell.test.tsx,
    packages/core/src/Table/__tests__/TableScroll.a11y.chromium.spec.ts,
    packages/core/src/Table/__tests__/Table.a11y.test.tsx,
    packages/core/src/Table/__tests__/Table.a11y.chromium.spec.ts,
    packages/core/src/Table/Table.perf.test.tsx,
    packages/core/src/Table/TableRowContext.test.tsx,
    packages/core/src/Table/plugins/rowIndex/useTableRowIndex.test.tsx,
    packages/core/src/Table/plugins/selection/useTableSelection.test.tsx,
    packages/core/src/Table/plugins/selection/useTableSelection.single.test.tsx,
    packages/core/src/Table/__tests__/TableSingleSelection.a11y.chromium.spec.ts,
    packages/core/src/Table/plugins/sortable/useTableSortable.test.tsx,
    packages/core/src/Table/plugins/sortable/useTableSortableState.test.tsx,
    packages/core/src/Table/plugins/sortable/__tests__/useTableSortable.a11y.test.tsx,
    packages/core/src/Table/plugins/rowExpansion/useTableRowExpansion.test.tsx,
    packages/core/src/Table/plugins/rowExpansion/useTableRowExpansion.glide.test.tsx,
    packages/core/src/Table/__tests__/TableRowGlide.a11y.browser.spec.ts,
    packages/cli/foundation/discovery/theming-targets.test.mjs,
    packages/cli/api/theme/targets/targets.test.mjs,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules:
  [
    module:Table/useTableActivation,
    module:Table/useTableGrid,
    module:Table/useTableRowExpansion,
    module:Table/useTableTreeData,
    module:Table/useTableInfiniteScroll,
    module:Table/useTableRowStatus,
    module:Table/useTableRowsVirtualization,
    module:Table/useTableColumnsVirtualization,
    module:Table/useTableColumnResize,
    module:Table/useTableLoadingState,
    module:Table/useTableCellPlaceholder,
    module:Table/useTableErrorBoundary,
  ]
families: []
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:container-padding,
    architecture:interaction-modality,
    architecture:public-component-api,
    architecture:icon-resolution-and-component-slots,
  ]
contributing: []
system_specs: [spec:AST-025]
---

# Table component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | The shared plugin protocol exposes optional immutable render context, declared row-model/whole-row ownership, and an observable `renderState` source with immutable loading/availability snapshots. `Table.virtualization` accepts the opaque rows or columns capability, or a list of both, with data and explicit `idKey`.                                                                                                                                                                                                                                                         |
| Behavior                | Table validates one canonical identity, admits compatible flat-row compositions, plans windows before cell construction, and coordinates one viewport, logical row sequence and paint resolution.                                                                                                                                                                                                                                                                                                                                                                                    |
| End-user impact         | Row activation remains independent from selection; loaded rows keep state and focus, and large flat tables bound mounted work without changing native table semantics.                                                                                                                                                                                                                                                                                                                                                                                                               |
| Builder impact          | Existing use without the new capabilities is unchanged, except that a wrapping children-mode table sizes its columns from content and scrolls when they do not fit (FR24), a Table whose block size is bounded scrolls inside its own Scroll region (FR33), and every Table's header row sticks to the nearest scrolling ancestor: that Scroll region, a scrolling container or the page (FR35). Windowing requires explicit identity and fixed-height layout; arbitrary row/detail/tree output does not silently enter the supported mode.                                          |
| Compatibility/readiness | Opt-in protocol additions preserve legacy row keys and body-relative ARIA without opt-in. New capabilities require their implementation and browser/performance verification before release. The `table-sort-indicator` (FR5) and `table-row-expand` (FR7) icon slots are additive, current, and await implementation; with no theme entry, output is unchanged. Block scrolling of a bounded Table (FR33) is a breaking change released in a minor; the sticky header row (FR35) and the filler track (FR34) are intentional layout changes, as Compatibility and migration states. |
| Review checks           | Reject a second key extractor, order-selected whole-row owners, rendering all cells before slicing, parallel scroll ownership, independent overlay writers or window-relative accessibility metadata.                                                                                                                                                                                                                                                                                                                                                                                |
| Governing rules         | Table owns the parent protocol; module records own capability behavior. Shared viewport behavior follows `spec:AST-025`; API caller burden follows `architecture:public-component-api`.                                                                                                                                                                                                                                                                                                                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

Table presents consistently structured data in semantic rows and columns. It owns
aggregate anatomy, the shared plugin protocol, canonical identity, render admission,
logical row metadata and coordinated scrolling. Each module owns its independent
public behavior and evidence, without privately replacing the Table renderer.

## Compatibility and migration

- Released default preserved: yes for capability opt-in. Without activation or
  virtualization, legacy reconciliation keys, body-relative `rowIndexStart` and
  `rowCount`, children composition, column floors and scroll behavior remain
  unchanged, except for the children-mode wrap layout, a bounded Table's block
  scrolling (FR33), the sticky header row (FR35) and a resizable Table's filler
  track (FR34) below.
- FR15 retains the approved row-expansion animatedLayout decision, including the no-glide boundary for grid/column dividers; these flat-data capabilities do not implement or amend that motion contract.
- Compatibility class: additive parent protocol and fixed-height windowing opt-in.
  Optional context arguments preserve existing shorter transform callbacks.
- Controlled/uncontrolled behavior: caller data, ordering, selection, activation,
  expansion and loading remain caller-owned. Dataset/order changes use new data
  references in the opt-in identity/windowing path; mutable-compatible `T[]` types
  do not freeze caller data. Adding/removing identity-dependent capability mode,
  including row windowing from `useTableRowsVirtualization`, is an explicit
  Table remount boundary; changing `activeKey`, eligibility or geometry inside
  that mounted mode is not a remount boundary.
- Retained width compatibility (DEC-2): the compact floor for an explicit column
  with omitted width is 60px rather than a zero-width flexible share. Per-column
  `proportional(value, {minWidth})` overrides that floor; explicit widths remain
  unchanged, except that a windowed table's recognized row-index cell consumer
  widens to fit its last position (FR13), and insufficient room uses the existing
  inline Scroll region. This
  existing default correction is not described as preservation of its former
  floor merely because the new capabilities are opt-in.
- Children-mode wrap layout (FR24, DEC-6): a children-mode table whose cells
  wrap sizes each column from its content, keeps every word whole that fits its
  column, and scrolls in the existing Scroll region when the columns do not
  fit, instead of dividing its width equally. Columns of a table that already
  fits follow their content. Data-driven tables and tables under
  `textOverflow="truncate"` are unchanged. This default change is not
  described as preservation.
- Bounded block size (FR33, DEC-11): a Table whose parent gives it a definite
  block size scrolls on both axes inside its own Scroll region, where its header
  row sticks (FR35). Compatibility
  class: breaking (`spec:AST-017` FR1), released in a minor as `[breaking]`: an
  app that listens to scroll events on its own element around the Table
  (infinite loading, scroll restore, a toolbar keyed to that element) stops
  receiving them for the Table's rows, because the Table's Scroll region now
  scrolls them. In a flex or grid pane, a Table beside a toolbar or
  pagination row takes only the space they leave, so the pane needs no outer
  scroll. A Table whose box gets no definite block size is unchanged, and so is a
  row-windowed Table's block sizing: a block container with a definite height
  bounds it to its height, with or without siblings (FR33), so it has no compatibility change. Migration: attach those listeners to the
  Table's Scroll region through its scroll-wrapper HTML attributes (FR1), or
  remove the parent's definite block size to keep the previous sizing.
- Sticky header row (FR35, DEC-12): compatibility class: an intentional layout
  change shipped as `[feat]` (`spec:AST-017` FR3, FR7), with no source change
  for any caller. Every Table's header row sticks to the block-start edge of the
  nearest scroll container that scrolls the Table's rows: its own Scroll region
  when it is bounded (FR33), else a scrolling container or the page. A person
  keeps the column headings in view while the rows scroll. Header semantics,
  roles and interactions are unchanged, and the header leaves view with the
  Table's last row. Migration: none required.
- Filler track (FR34): compatibility class: an intentional layout change shipped
  as `[feat]` (`spec:AST-017` FR3, FR7), with no source change for any caller.
  Migration: none required; to keep the previous look, a caller leaves the last
  column's key out of `columnWidths`, which the implementation's Changeset
  names (`spec:AST-017` FR3). A Table without column resize, or whose `columnWidths`
  holds no width for the last column, is unchanged. Once the last column's width
  comes from `columnWidths`, space the columns do not fill shows as an empty
  trailing track instead of widening the last column
  (`module:Table/useTableColumnResize` FR11), in four cases:
  1. narrowing any column leaves the space it gives up as filler instead of
     growing the last column;
  2. a Table whose box widens after a drag shows the added space as filler
     instead of stretching the columns;
  3. a Table that mounts with a stored last-column width shows it, and any
     filler, before any drag;
  4. a column hidden through column settings after a drag leaves its space
     as filler instead of growing the last column.
- Retained scroll/target compatibility (DEC-1): shared viewport behavior follows
  `spec:AST-025` FR12, FR14, FR19 and FR21. Effective keyboard access, fitting
  pass-through and inline containment remain on the existing wrapper/content box.
  The canonical `table` target replaces the removed `base-table` alias; consumer
  migration instructions remain with the public docs and release owner.
- Single selection (FR6, DEC-7): `useTableSingleSelection` is a separate import
  and `useTableSelectionState` takes an optional `selectionMode`; without them,
  or with `'multiple'`, selection renders, behaves and loads as before.
- Additive theme surface (FR5, FR7): a theme may map the Sort indicator glyph
  through `componentIcons['table-sort-indicator']` and the Expansion glyph through
  `componentIcons['table-row-expand']`; with no entry, both glyphs are unchanged.
- Column header groups (FR28-FR31, DEC-9): additive. A data-driven Table
  without the `useTableHeaderGroups` plugin, or whose columns list no
  `headerGroups`, renders one header row, its released header.
- Migration decision: DEC-1/DEC-2 govern those retained corrections; DEC-4/DEC-5
  govern the capability additions and their distinct opt-in/remount boundary;
  DEC-11 governs FR33 and its migration above, DEC-12 governs FR35, and
  `module:Table/useTableColumnResize` DEC-8 governs FR34, which needs no
  consumer edit.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Table, Scroll region and observed content box, Header, Body, conditional Footer,
  Row, Column header cell and Cell, and their eight canonical targets.
- The filler track (FR34), which is presentational and has no target.
- Stable sort/selection/expansion placement and default empty-state composition.
- Shared transforms, sequential phase order, named ordering, slot protocol,
  failure isolation and stable plugin-array identity.
- Canonical key resolution and opt-in validity, row classification, declared
  whole-row conflict handling, immutable transform context and pre-cell render planning.
- The coordinated viewport, logical positions and parent row-paint resolution.
- The loading, cell and row fallbacks (FR26, FR27): where Table renders placeholder
  rows, the placeholder inside a cell and the error boundary inside a row, the
  shared placeholder cell, and the order in which they compose.
- The group header rows that the columns' `headerGroups` produce under the
  `useTableHeaderGroups` plugin, with their Group header cells and Group filler
  cells (FR28-FR31).
- `Table/internByIdentity.ts`: keeps resolved columns and merged plugins stable
  across renders by input identity, with no state or ref; each entry is written
  once, on first sight of an identity path, and never changed
  (`architecture:react-component-runtime` INV17's lazy one-time
  initialization), so a render React discards can only add entries, never
  change the array a later render gets; BaseTable and useBaseTablePlugins import
  it; no existing helper keys a list by its items' identities.
- `Table/tableHeaderControl.stylex.ts`: the 1.25rem-tall box (20 px at the
  default text size, within the heading's line) of a control beside a
  header cell's label, so the control fits the header's line and does not
  grow the header row where the heading fits beside it; the filtering plugin
  applies it to the filter trigger's icon-only Button, as the input clear
  button sizes its own.

**Does not own / non-goals**

- Module-local callbacks, load completion/retry, active-state meaning, window
  range/focus policy or performance targets; their module records own them.
- CheckboxInput/Indicator/Icon/EmptyState visuals, caller cell/detail/footer content,
  product ordering, fetching, caching, routing and stale product responses.
- New targets or corrections of existing target-reachability gaps.
- Pagination, filtering, column-management, tree, grouping, sticky-column, or
  context-menu anatomy beyond the stable parts explicitly recorded here.
- Tree, grouping, expanded details, arbitrary structural row replacement or
  variable-height content in the fixed-height v1 admission domain.
- A global correction of legacy nonvirtualized paginated ARIA.
- TableHeader, TableBody, TableFooter, and TableRow element contracts;
  `component:TableHeader`, `component:TableBody`, `component:TableFooter`, and
  `component:TableRow` own them.
- TableCell, TableHeaderCell, and TableSelectionToolbar contracts;
  `component:TableCell`, `component:TableHeaderCell`, and
  `component:TableSelectionToolbar` own them.

## Public concepts

| Concept                    | Closed values or states                                                                       | Meaning                                                                  | Availability by variant/orientation/state                                                 | Default                                  | Owner                 | Stability | Invalid-value behavior                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------- | --------- | ------------------------------------------------------------------------------------------------------------ |
| Plugin collection          | Named record or absent                                                                        | Ordered `TablePlugin` contributions                                      | Data mode                                                                                 | Absent                                   | Table                 | Stable    | Development warns for unknown transform keys, non-functions and empty plugins; unsupported keys are ignored. |
| Plugin transform           | Column, element, wrapper, context                                                             | One sequential parent phase                                              | Applicable phase                                                                          | Omitted is a no-op                       | Table                 | Stable    | Throw preserves accumulated value                                                                            |
| Render mode                | `data`, `children`                                                                            | Actual parent rendering branch, including empty data                     | Render/wrapper context                                                                    | Parent-derived                           | Table                 | Stable    | New data-only capability is inert in children mode                                                           |
| Canonical key              | String or finite number; missing/invalid/duplicate                                            | One resolved identity for callbacks, state and reconciliation            | Explicit identity opt-in                                                                  | Existing `idKey`                         | Table                 | Stable    | Invalid activation is inert; windowing fully renders with a diagnostic                                       |
| Transform context          | `TableRowContext`, `TableRenderContext`                                                       | Parent-owned immutable semantic facts and stable viewport reference      | Optional fourth row-transform, sixth cell-transform and second wrapper-transform argument | Supplied by Table                        | Table                 | Stable    | Missing context disables the dependent capability                                                            |
| Row model                  | `flat`, `tree`, `grouped`, `detail`, `custom`                                                 | Plugin's declared structural row model                                   | `TablePlugin.rowModel`                                                                    | No claim for an undeclared body modifier | Table                 | Stable    | Unsupported model disables the new flat-only capabilities                                                    |
| Whole-row owner            | `activation`, `expansion`, `navigation`, absent                                               | Plugin's declared whole-row interaction, not ordinary analytics/controls | `TablePlugin.wholeRowOwner`                                                               | Absent                                   | Table                 | Stable    | Competing claims neutralize activation independent of order                                                  |
| Selection mode             | `multiple`, `single`                                                                          | Any number of rows through checkboxes, or one row through a radio group  | `useTableSelectionState` option; `useTableSingleSelection` draws the radios               | `multiple`                               | Table                 | Stable    | Any other value takes `multiple`                                                                             |
| Module render-state source | Stable `subscribe`, `getSnapshot`, `getServerSnapshot` with immutable `{isLoading, hasMore?}` | Drives loading-sensitive parent rendering before sections are built      | Optional `TablePlugin.renderState`                                                        | Absent                                   | Table                 | Stable    | Missing source preserves ordinary empty rendering                                                            |
| Windowing capability       | Opaque `TableVirtualizationCapability`, a list of up to one per axis, or absent               | Pre-cell planning from the rows and columns virtualization hooks         | `Table.virtualization` in data mode with explicit `idKey`                                 | Absent                                   | Table/module boundary | Stable    | Invalid geometry/content falls back to full rendering                                                        |
| Column header groups       | `TableColumn.headerGroups`: a list of `{key, header}`, outermost group first, or absent       | The groups above one column, one per group header row                    | Data mode with `useTableHeaderGroups()` in `plugins`                                      | Absent                                   | Table                 | Stable    | An empty list or an absent field puts the column under no group                                              |

Public availability is stable from first release; compatibility is additive.

`TableRowContext` supplies canonical `key`, `identityStatus` (`valid`, `missing`,
`invalid`, `duplicate`), row `kind` (`product`, `synthetic`, `unknown`), zero-based
`logicalIndex`, `logicalRowCount`, `headerRowCount` and the render context.
An admitted flat product dataset has `kind=product`; an unsupported structural
model may expose `unknown` rather than inventing a synthetic/product distinction.
The new flat-only capabilities are inactive for that model before row transforms.
`TableRenderContext` supplies `mode`, admitted row model, logical/header counts
and a stable parent-owned viewport reference. Context is semantic output, not a
caller-maintained second data/key/offset bundle; changing a referenced viewport
notifies resource consumers through the shared owner.

A body-row transform keeps its existing props/item/index arguments and may consume
an optional fourth context; a body-cell transform keeps its existing five arguments
and may consume the same context as an optional sixth argument. A wrapper transform
may consume an optional second render context. The row index is the logical index
in the complete input dataset, never renumbered because only a window is mounted.
Default and recognized row-index cell consumers receive that same parent position,
without building a second sliced-data/key lookup. Legacy row-index configuration
continues outside virtual mode; explicit nondefault position overrides conflict with
the virtual sequence and take the full-render fallback. Missing context from a
manual legacy transform call is not fabricated by a module.

`TablePlugin.renderState` optionally supplies a stable external-store source with
`subscribe`, `getSnapshot` and `getServerSnapshot`. Its immutable snapshot contains
`isLoading: boolean` and optional `hasMore: boolean`; the loading module publishes
both from the same controlled configuration and request lifetime. The snapshot is
referentially stable until either value changes; Table consumes it before building
sections. FR20 owns row-count interpretation: an admitted contribution with
`hasMore=true` marks a windowed table's remote total unknown, independently of its
current busy state. Absent `hasMore` makes no incremental-total claim. The source
introduces no caller-owned loading client, total-count prop or extra hook input.
It communicates a plugin's otherwise opaque in-flight latch before parent section
construction; `emptyState` alone accepts caller content but cannot observe that
module-owned request state without duplicating it in the caller. This is a plugin
protocol capability, not a new specialized caller loading prop. Explicit caller
empty content and `false` retain precedence over automatic default-message
suppression; FR27's placeholder rows are the one exception, and take the empty
row's place while they show. Without a render-state contribution, ordinary EmptyState behavior is
unchanged. Loading and viewport changes
notify their real shared owner, rather than relying on mutations of a ref as the
sole source of rendered output.

Consumer data, columns, props, module signatures and usage remain documented in
`Table.doc.mjs` and the member and module docs.

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                                                                                | Evidence state                                                                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1  | By default, Styled Table renders one named Scroll region around one observed content box and one semantic Table. The Scroll region takes the Table's own name (its `aria-labelledby`, else its `aria-label`), and a generic table name only when the Table has none. Its applicable axis is inline by default, and both inline and block when the Table's block size is bounded (FR33) or a data-mode Table is given a rows capability, alone or beside one columns capability, whether its rows window or fall back to full rendering (FR19). The viewport enters the keyboard order while at least one applicable axis effectively overflows. Inline overscroll is contained only while inline scrolling is effective; block chaining stays allowed, and fitting content passes gestures to its ancestor. Explicit scroll-wrapper plugin HTML attributes remain authoritative.                                                                                                                                                                                                                                                                                                                                                                                                                                          | `spec:AST-025` FR12, FR14, FR19, FR21; current source, docs, and tests                                               | Legacy inline entry/containment verified; both-axis opt-in entry requires implementation evidence                                                                                    |
| FR2  | Data-driven mode renders a Body section and a Header section with Column header cells when columns are present. Without windowing, each data item renders a standard Row and Cells; FR18 limits row/cell construction to the admitted mounted plan. Empty data renders the configured empty-state row when enabled, subject to FR22's default initial-loading suppression; FR27's placeholder rows take that row's place while they show. It never creates a Footer section. Each Column header cell shows its column's `header`, and the column `key` only when `header` is omitted, `null`, or `undefined`; any other `header` renders as React renders it, so `header: ''`, the blank header of an actions column, renders an empty Column header cell, not the key (`architecture:react-component-runtime` INV16). With `textOverflow="truncate"`, a default cell measures its truncation on its first hover, tap or focus, through `component:Text` FR4's tooltip interest, not when it mounts; its Tooltip module loads with the page (`architecture:component-import-boundaries` DEC-6). Implementation gap: `Text/TruncationTooltip.tsx` loads the Tooltip module after the first paint for a table of default cells.                                                                                             | Current source, docs, and tests; `architecture:component-import-boundaries` DEC-6                                    | Legacy rendering verified; FR18/FR22 exceptions require implementation evidence                                                                                                      |
| FR3  | Children mode passes caller composition through to the Table. TableHeader, TableBody, and TableFooter provide the respective sections, and TableRow, TableHeaderCell, and TableCell provide standard rows and cells.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source, docs, and tests                                                                                      | Verified current composition; no new API or DOM rule                                                                                                                                 |
| FR4  | `Table.doc.mjs` is the canonical aggregate consumer owner for the eight current targets: `table`, `table-scroll-wrapper`, `table-header`, `table-body`, `table-footer`, `table-row`, `table-cell`, and `table-header-cell`. Member docs retain direct lookup metadata through `subComponentOf: 'Table'`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current docs and CLI target tests                                                                                    | Verified parent ownership; focused placement coverage is partial                                                                                                                     |
| FR5  | For a sortable column, useTableSortable renders a Sort control around the column label, an Icon-owned Sort indicator glyph, and a numeric Sort priority only while multi-sort has more than one active entry. The Sort indicator glyph resolves through the `table-sort-indicator` component icon slot, passing `{direction}`: `ascending`, `descending`, or `none` while the column is unsorted. With no theme entry it is `arrowUp`, `arrowDown`, or `arrowsUpDown`. When the slot resolves to no icon (a theme value of `null`, a slot function that returns `null`, or a request with `icon: null`), only the glyph is hidden: the Sort control, its label, its sorting, and the header's `aria-sort` remain, the hidden glyph takes no space beside the label, and a sorted column then shows no visible sort cue. A request `size` changes only the glyph, never the Sort control or the header row.                                                                                                                                                                                                                                                                                                                                                                                                                | Current source, docs, and tests; `architecture:icon-resolution-and-component-slots/INV2,INV4–INV8` for the icon slot | Control and priority are tested; glyph presence is source-inspected only; the icon slot awaits implementation                                                                        |
| FR6  | useTableSelection renders CheckboxInput-owned Selection controls in the generated selection Column header cell and each selectable body Cell; selection remains row state rather than separate anatomy. `useTableSingleSelection` (DEC-7) instead puts in each selectable body Cell a native radio drawn by the `radio` indicator (`component:Indicator`), named, sized and placed as the row checkbox, with the row checkbox's focus ring, pressed paint and touch hit area. A Table's mounted radios form one radio group: one Tab stop; arrow keys move the choice and stop on a disabled radio, which stays focusable and is never chosen. The header cell holds only hidden text naming its column. A choice calls `onSelectItem` with `isSelected: true`; a chosen radio stays chosen; select-all callbacks are optional, never called. `useTableSelectionState`'s `selectionMode: 'single'` replaces the set on each choice, a chosen disabled row included, and is never all or indeterminate. Two or more controlled keys keep their row state and warn once in development, as does a single-mode config given to `useTableSelection`.                                                                                                                                                                          | Current source, docs, and tests; single selection: DEC-7                                                             | Verified stable delegated controls; a selected row carries the `table-row` `selected` theme state (`component:TableRow` FR5); single mode: specified, release verification required  |
| FR7  | For an expandable row, useTableRowExpansion renders an Expansion control with an Icon-owned Expansion glyph and conditionally appends an Expanded detail panel whose cell spans the column count captured by that plugin's `transformColumns` step, plus the filler track when it renders (FR34). The Expansion glyph resolves through the `table-row-expand` component icon slot, passing `{expanded}`. With no theme entry it is `chevronRight`. Whatever the slot resolves, the control turns the glyph a quarter turn while the row is expanded and mirrors it in right-to-left layouts. When the slot resolves to no icon (a theme value of `null`, a slot function that returns `null`, or a request with `icon: null`), only the glyph is hidden: the Expansion control, its name, `aria-expanded`, and its toggling remain, and the control shows no glyph. A request `size` changes only the glyph.                                                                                                                                                                                                                                                                                                                                                                                                              | Current source, docs, and tests; `architecture:icon-resolution-and-component-slots/INV2,INV4–INV8` for the icon slot | Verified stable plugin parts; current target gaps remain; the icon slot awaits implementation                                                                                        |
| FR8  | Empty data renders the default compact EmptyState unless the caller supplies replacement content or disables it, with FR22 suppressing only the default during admitted initial loading. While FR27's placeholder rows show, they take the place of the empty-state row, caller content included.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Current source, docs, and tests                                                                                      | Legacy delegation verified; FR22 loading exception requires implementation evidence                                                                                                  |
| FR9  | Table converts the caller's named plugin record into one ordered array after its built-in styling plugin. Known names use the current canonical sequence `columnSettings → sort → tree → selection → pagination`; every other name follows that known set while preserving its record insertion order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source and docs                                                                                              | Current shared ordering; canonical-name coverage is source-inspected                                                                                                                 |
| FR10 | Every applicable non-context transform runs sequentially in the resolved plugin-array order, so a later plugin receives the value returned by every earlier successful plugin. A throwing transform reports a development error and leaves the prior accumulated value in the pipeline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                                                                             | Sequential composition is tested; failure isolation is source-inspected                                                                                                              |
| FR11 | `transformColumns` completes before element transforms. Table then applies table, header-cell/header-row, body-cell/body-row, scroll-wrapper, and context phases at their render points. Header-cell contributions use `before`, `content`, `after`, `overlay`, and `below` slots. Content in a header cell's `overlay` slot never joins the header's accessible name. Context transforms run in reverse so the first plugin becomes the outermost provider.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source, types, and tests                                                                                     | Transform application is tested; complete cross-phase order is source-inspected                                                                                                      |
| FR12 | When built-in and named plugin references are unchanged, Table reuses the resolved plugin array; unknown/custom plugin value identity and insertion order remain stable inputs to memoization.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Current source and performance tests                                                                                 | Current performance contract; focused named-order coverage is partial                                                                                                                |
| FR13 | In data-driven mode, each explicit column whose `width` is omitted keeps one equal flexible share and a 60px readability floor. A column sets its own floor with `proportional(value, {minWidth})`, which replaces the 60px floor for that column; Table has no table-wide floor setting. Resolution is a pure function of the final column definitions: row values, rendered header/body measurement, locale, sorting, filtering, virtualization, and loading state do not change any floor. Explicit pixel and proportional widths retain their authored floors. One exception: in a windowed table, a recognized row-index cell consumer, such as the `useTableRowIndex` column, widens to fit the last position in its own font and padding. Table measures this in its first client layout pass and again whenever the logical row count or the column's font or padding changes, before a wider position paints, so windowing never clips a mounted position or falls back mid-scroll; unwindowed tables keep the authored width. When the resolved floors exceed available inline space, the existing Scroll region provides horizontal overflow.                                                                                                                                                                  | `component:Table/DEC-2`; current source and tests                                                                    | Verified by width-resolution unit coverage and the ResponsiveScroll real-browser geometry fixture; the windowed row-position floor awaits implementation evidence                    |
| FR14 | Wherever Table shows a row divider, including while rows glide and in pinned columns, the divider has the width, style and colour the row's border would have: the theme's tokens and any app override on `tr`, `tbody` or `td` borders, so customizations still show.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `component:Table/DEC-3`                                                                                              | Verified by row-expansion glide unit coverage and real-browser divider checks, pinned cells and an open panel included; a transient 1 px WebKit pinned-cell step is a recorded gap   |
| FR15 | `useTableRowExpansion` takes an `animatedLayout` option, the handle `spec:AST-105` FR1 defines: when an Expanded detail row opens, the panel plays in and the rows after it glide to their new places; when one closes, it hides at once and the rows after it glide up into its space (`spec:AST-105` Coverage). The Expansion glyph turns on the same motion; under reduced motion the rows move without travel (`spec:AST-105` FR4). Without the option, rows change at once. A table that draws column lines (`dividers="grid"` or `"columns"`) does not glide yet: with the option its panel and rows change at once, as without it, and the glyph keeps its own turn. A `panelVariant="muted"` panel paints its wash on its cell, so the wash slides in with the panel's content (`spec:AST-105` FR9).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `spec:AST-105` FR1, FR4, FR9; owner decision, 2026-10-26                                                             | Opening and closing glides, the case without a handle, the glyph's turn, reduced motion and column lines are tested; the panel's entrance and its hide on close are source-inspected |
| FR16 | Activation, windowing and the grid use one explicit canonical `idKey`. Property keys resolve valid strings/finite numbers through the existing string projection; function keys retain string/finite-number type. Missing, null, nonprimitive, nonfinite and duplicate values are invalid for these opt-ins. Table validates the complete logical dataset on data/key changes and supplies status; activation is inert on invalid rows, windowing falls back to full rendering and the grid is inert while any row is invalid. Internal type-tagged reconciliation keys distinguish numeric `0` from string `"0"` without changing callback equality. Invalid fallback keys are deterministic per record but promise no preserved state under invalid identity. Legacy keys without these opt-ins remain unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | DEC-4; identity and compatibility boundary                                                                           | Specified; release verification required                                                                                                                                             |
| FR17 | Table supplies immutable `TableRowContext` and `TableRenderContext` rather than requiring module extractors or DOM mode inference. Row model and whole-row owner declarations precede eligibility/element transforms. Flat capability admission excludes tree/grouped/detail/custom structural output and unknown body modifiers without a compatible declaration. First-party `useTableSelection`, `useTableSingleSelection` and `useTableStickyColumns` declare `rowModel: 'flat'`; their selection cells and pinned-cell wrappers preserve flat product-row structure. More than one whole-row owner claim, including repeated activation entries, neutralizes activation in either plugin order, preserves the old owners and non-owning handlers, and emits one development diagnostic. A custom callback that owns a whole-row action must declare it; Table never infers arbitrary callback intent.                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-4; shared protocol                                                                                               | Specified; release verification required                                                                                                                                             |
| FR18 | `Table.virtualization` takes one opaque geometry capability, or a list with at most one rows and one columns capability; runtime admission requires data mode, explicit identity and constrained content together. The optional prop preserves the exported Table props interface; invalid combinations take the diagnostic full-render fallback. Table resolves complete input order, columns and identity, then plans mounted keyed records and inaccessible gaps before cell construction. Only mounted product/focus-island records enter element transforms. Default virtualized cells use existing single-line `textOverflow="truncate"`; explicit wrap, arbitrary row/cell renderers or unsafe structural output falls back to full rendering. Without opt-in, default wrapping and ordinary rendering remain unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | DEC-5; native rendering and bounded work                                                                             | Specified; release verification required                                                                                                                                             |
| FR19 | A data-mode Table given a rows capability, alone or beside one columns capability, uses the existing Table viewport/content-box composition on both logical axes, and its block size is the height its parent gives it (FR33), whether its rows window or fall back to full rendering, so a fallback costs rendering time, not layout. Column windowing alone and an invalid virtualization list keep the Table's block sizing, so a columns-only Table scrolls on the block axis exactly when FR33 applies; a caller-provided scroll wrapper keeps its own sizing, and children mode is unchanged. Effective inline overflow contains chaining; block chaining remains allowed. Keyboard access, logical mapping, sticky/header/column behavior and geometry consumers share that owner, stable refs, pooled resize work and at most one scroll subscription/pending frame. No module creates a parallel ScrollableArea, detector or unknown external root. A module that observes intersection roots in the Table block viewport only while rows window, since a fallback can grow to its content in a parent with no height; otherwise it uses viewport intersection. Absent wrapper/context does not fabricate an after-table surface.                                                                                | DEC-5; `spec:AST-025` FR12/FR18/FR19                                                                                 | Specified; release verification required                                                                                                                                             |
| FR20 | In virtualized flat nonempty data, the parent logical sequence assigns header indices 1 through H and product row i index H+i+1. Table owns `aria-rowcount`: it is `-1` while any currently admitted incremental-loading render-state contribution reports `hasMore=true`, including idle, busy and retry-paused states; otherwise it is the complete current count H+N. Loading publishes availability, not a separate total or ARIA writer, and virtualization consumes this same parent rule. Appending while more data remains does not turn the unknown total into a loaded-row count; exhaustion makes the total exact and renewed availability makes it unknown again. Visible numbering derives i+1 from the same zero-based index. Inaccessible gaps are excluded. Logical parity/final-row state, not gap-relative DOM position, controls striping/dividers. Caller legacy offsets/counts conflict with this mode and cause full-render fallback rather than a second source of truth. Empty data uses the existing placeholder/disabled-empty branch without a virtual metadata override. Nonvirtualized paginated metadata remains unchanged.                                                                                                                                                                 | DEC-5; complete semantic sequence                                                                                    | Specified; release verification required                                                                                                                                             |
| FR21 | Selection and activation publish semantic row state to one parent-coordinated paint resolution path. Selection wash wins while selected with row highlight enabled; otherwise activation's component fallback may apply, and the activation-owned non-colour cue remains independent. `hasRowHighlight=false` removes only selection wash. One effective overlay reaches ordinary/pinned cells and gives the same output for selection-first or activation-first updates; clearing either state restores the other applicable state, hover/striping and focus. No competing module writer removes another module's overlay or changes selection semantics. Row plugins publish their row state to Table, and Table alone writes the fill that row state produces.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Shared row-state ownership; activation presentation boundary                                                         | Specified; release verification required                                                                                                                                             |
| FR22 | A loading module's stable render-state source notifies Table before section construction. Table resolves current data-mode, flat-model and wrapper admission first and ignores loading contributions from unsupported or no-chrome configurations. While admitted complete data is empty and effective loading is true, Table suppresses only the default EmptyState; explicitly caller-owned empty/error content remains caller-controlled, except while FR27's placeholder rows take the empty row's place. Completion/reset restores ordinary empty behavior if appropriate. If exhaustion removes the focused manual command, or virtual-row removal otherwise detaches current focus, the existing focus owner moves focus first to the named Table Scroll region with `preventScroll`, using temporary programmatic-only focusability when it has no sequential stop. No move occurs when the caller already moved focus to a surviving successor or focus already left the removed subtree; the temporary attribute is removed/restored on departure without changing explicit caller attributes.                                                                                                                                                                                                                  | Loading/render and focus ownership boundary                                                                          | Specified; release verification required                                                                                                                                             |
| FR23 | While columns window, Table owns `aria-colcount`, the full column count, and each mounted header and body cell's full-table `aria-colindex`; spacer cells carry neither, and without column windowing neither attribute is added.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `module:Table/useTableColumnsVirtualization` FR5; DEC-5                                                              | Specified; release verification required                                                                                                                                             |
| FR24 | In children mode with wrapping cells (`textOverflow="wrap"`, the default without windowing), each column takes the width its content needs: a cell breaks a word only when that word alone cannot fit its column, and a header label stays on one line at its full width. When the columns need more inline space than the Table has, the Scroll region (FR1) scrolls them; columns that fit follow their content instead of sharing the width equally. Under `textOverflow="truncate"`, header and body cells keep to the Table's box and end in an ellipsis. Data-driven column widths follow FR13 and do not change with cell content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-6                                                                                                                | Verified by `TableHeaderCell.test.tsx` and the `ChildrenModeNarrow` story play assertions in Chromium                                                                                |
| FR25 | Table treats `null`, `undefined` and an Invalid Date (a `Date` whose time is `NaN`) as missing cell values. The default cell renderer, used for a column without `renderCell`, renders a missing value as an empty cell and never throws for one; a valid `Date` renders as its ISO text. `useTableSortableState`'s default comparator sorts missing values, and `NaN`, after every other value in ascending order and before them in descending order, and never throws for an Invalid Date. A column's `renderCell` and a `comparators` entry replace these defaults for their key.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Owner decision, 2026-11-19                                                                                           | Implemented; unit-tested                                                                                                                                                             |
| FR26 | Table renders the fallbacks that `useTableLoadingState`, `useTableCellPlaceholder` and `useTableErrorBoundary` declare, in data mode only; in children mode it ignores them and reports one development warning. A fallback declaration is private to its module's hook: a custom plugin cannot declare one, and the public `TablePlugin` type does not change. The first declaration of each kind in plugin order applies; a later one reports one development warning and is ignored. Without these hooks, Table output is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | DEC-8                                                                                                                | Specified; implementation and verification required                                                                                                                                  |
| FR27 | Placeholder rows are native rows in the Body with the row's column structure: one placeholder cell per mounted column, with the column's width and alignment, and the column window's spacer cells. They are hidden from assistive technology, run no plugin transforms and carry no row key, row index, selection, activation or menu. The shared placeholder cell holds one Skeleton text line, one body text line tall. A cell's placeholder boundary sits inside its cell element; a column renderer a plugin wraps keeps its wrapper around the placeholder. A row's error boundary sits inside its row element around its cells; when it fails, one error cell spans every mounted cell of the row, spacer cells included, as a row gap does. The row boundary is the outer one: a suspending cell shows its placeholder, and a throwing cell fails its row. While an admitted incremental-loading source is busy as the loading state's busy start begins (FR22), the loading state does not announce that start.                                                                                                                                                                                                                                                                                                  | DEC-8                                                                                                                | Specified; implementation and verification required                                                                                                                                  |
| FR28 | In data-driven mode, a column may list `headerGroups`: the groups above it, each a `key` and a `header`, from the outermost group to the innermost. When the Table's plugins include `useTableHeaderGroups()` and at least one resolved column lists a group, the Header section renders one group header row for each level above the column header row. The number of levels is the longest list. The lists align at the column header row: a column's innermost group is in the row directly above its Column header cell, and a column with a shorter list has no group in the rows above its outermost group. In children mode, columns do not apply and the caller composes the header rows. A Table without the plugin, or whose columns list no group, renders one header row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | DEC-9                                                                                                                | Specified; release verification required                                                                                                                                             |
| FR29 | In one level, adjacent columns share one Group header cell when they list the same key at that level and the same keys at every level above it. That cell spans those columns and shows the `header` of the first of them. Each run of adjacent columns without a group at a level gets one empty Group filler cell in that row. A Group filler cell has no content, takes no focus and draws no bottom divider, so the empty space above a column reads as part of its Column header cell. Table builds the runs from the final column order after every `transformColumns` step: a hidden column narrows its group, and a column that moves out of its group's run splits the group into parts that each show the group's `header`. Column header cells stay in the column header row with their own transforms and controls. A Group header cell holds no Sort, Selection or resize control.                                                                                                                                                                                                                                                                                                                                                                                                                           | DEC-9                                                                                                                | Specified; release verification required                                                                                                                                             |
| FR30 | A Group header cell is a `th` with `scope="col"` and a `colSpan` that counts the columns of its run, so under the HTML table model it heads every column it spans, and assistive technology reads each Column header cell and its cells under their groups. A Group filler cell is a `td`. Column header cells keep `scope="col"`. The group header rows come before the column header row in the Header section, and none of them takes body-row striping, hover or row-state fill. `transformHeaderRow` and `transformHeaderCell` change only the column header row and its cells. `TableRenderContext.headerRowCount` and `TableRowContext.headerRowCount` count every header row, and FR20's H is that count: in a windowed table the header rows take `aria-rowindex` 1 through H, and the first product row takes H+1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-9; HTML table header scope                                                                                       | Specified; release verification required                                                                                                                                             |
| FR31 | A run that crosses the edge of a pinned start or end run (`useTableStickyColumns`) splits at that edge. The part over pinned columns pins with them: a part over the start run sticks at the inline-start offset of its first column, and a part over the end run at the inline-end offset of its last column, with the same opaque base and edge shadow as the Column header cells below it. The part over scrolling columns scrolls with them. While columns window (FR23), each group header row lays out like the column header row. It has the same spacer cells in the same places, a run that a spacer divides renders one part on each side of the spacer, and each part spans only its mounted columns. Each Group header cell and Group filler cell then carries the full-table `aria-colindex` of its first mounted column; spacer cells carry neither attribute.                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-9; `module:Table/useTableColumnsVirtualization` FR5                                                              | Specified; release verification required                                                                                                                                             |
| FR33 | The Table's block size is bounded when its parent's layout gives the Table's own box a definite block size: as a flex or grid item in a parent with a definite block size, the Table takes the space its siblings leave it, and the height row windowing uses is the same one (FR19). A block container with a definite height bounds a row-windowed Table to the container's height: its Scroll region takes that height even when the container also holds siblings, which then overflow the container. A block container does not bound a Table without row windowing: that Table's box sizes to its rows. In a flex or grid parent, a bounded Table's own Scroll region takes that size and never more, so siblings such as a toolbar, heading or pagination row stay in view in the parent without a second scroller. The Scroll region scrolls on both axes, and the header row sticks at its block start while rows scroll under it (FR35). Sticky columns (`useTableStickyColumns`) keep their place in both directions. Table adds no second scroll region, and a caller does not wrap Table in another scroller to get this. A Table whose box gets no definite block size grows with its rows and scrolls inline only, as before (DEC-11), and its header row sticks to the nearest scrolling ancestor (FR35). | DEC-11                                                                                                               | Specified; release verification required                                                                                                                                             |
| FR34 | In a Table that uses column resize (`module:Table/useTableColumnResize`), when the last column's width comes from `columnWidths` (set by a drag or restored by the app) and the columns' widths together are narrower than the Scroll region, Table appends one filler track after the last column: one empty trailing cell in each header, body and footer row that takes the leftover inline size and carries its row's striping and hover, its dividers (FR14), and the fill Table writes for its row state, including activation's component fallback (FR21). While `columnWidths` holds no width for the last column, the columns keep their released sizing. A filler cell holds no content, has no theme target, takes no focus, and is hidden from assistive technology (`aria-hidden="true"`). It adds nothing to `aria-colcount` or `aria-colindex` (FR23), it is the row's last cell under column windowing (`module:Table/useTableColumnsVirtualization` FR4), and a row-wide span such as the Expanded detail panel's `colSpan` (FR7) includes it. A Table without column resize keeps its released column sizing.                                                                                                                                                                                           | `module:Table/useTableColumnResize` DEC-8                                                                            | Specified; release verification required                                                                                                                                             |
| FR35 | The Header section sticks to the block-start edge of the nearest scroll container on the Table's block axis, with no prop and no caller wiring: the Table's own Scroll region when its block size is bounded (FR33), else an ancestor scroll container such as a fixed-height Card or a scrolling pane, else the page. While the Scroll region's applicable axes fit, it is not a scroll container: it clips on both axes (`spec:AST-025` FR21), and Table does not ask it to keep sticky containment, so the header reaches the ancestor. An ancestor whose overflow makes it a scroll container is the nearest one, whether or not it scrolls. Every header row, group header rows (FR28) included, sticks as one Header section. The stuck header has an opaque surface and stacks above body rows and pinned body cells, so rows scroll under it; pinned header cells keep their inline place (`useTableStickyColumns`). The header stays inside the Table's box, so it leaves view with the Table's last row. Native `position: sticky` places it; no script moves the header.                                                                                                                                                                                                                                       | DEC-12; `spec:AST-025` FR10, FR11, FR21                                                                              | Specified; release verification required                                                                                                                                             |

### Current evidence and gaps

- FR35 gap: header cells have no sticky position (`position: static`, or
  `relative` where they hold header controls), so the header row scrolls out
  of view in every scroll context.
- FR35 gap: when a Table that is not bounded has columns wider than its box,
  its Scroll region scrolls inline, and CSS couples the axes (`spec:AST-025`
  FR11, FR17): `overflow-x: auto` makes the region a scroll container on the
  block axis too. The header then sticks to the region, which does not scroll
  on the block axis, and leaves view while a container or the page scrolls.
  The system has no CSS-only mechanism that scrolls the region inline and lets
  the header stick to an ancestor on the block axis.
- FR35 gap: the header sticks at the scroller's block-start edge itself, with
  no offset, so a caller element that sticks at the same edge of the same
  scroller covers the header or is covered by it.
- The `table`, `table-scroll-wrapper`, `table-row`, `table-cell`, and
  `table-header-cell` placements have focused runtime assertions. The
  `table-header`, `table-body`, and `table-footer` placements are source-inspected;
  existing section tests assert element structure and prop forwarding but not the
  target classes.
- Sort tests assert the Sort control, labels, state, and conditional priority, but
  the test named `renders sort icon for sortable columns` checks only the buttons.
  Sort indicator glyph presence is source-inspected and lacks focused regression
  evidence. Selection and expansion suites assert their stable controls, states,
  and panel structure; delegated Icon and CheckboxInput target classes also remain
  source-inspected.
- The Expanded detail panel uses raw `tr` and `td` elements rather than TableRow
  and TableCell, so the existing `table-row` and `table-cell` targets do not reach
  that panel wrapper. Its `colSpan` comes from the column count captured when the
  expansion plugin runs `transformColumns`; a later custom plugin can add or remove
  columns and leave the span stale. The current full-span test covers only the case
  where expansion captures the final column set. This contract records both gaps
  and does not correct them.
- FR5 gap: a sortable column whose `header` holds its own control nests that
  control inside the Sort control. In development the column warns when its
  header first renders holding one.
- While rows glide, WebKit can draw a row's divider (FR14) one pixel higher or
  lower under a pinned cell than under the scrolling cells: at some fractional
  positions of the gliding row, the two parts round to different pixels. The step
  lasts only while the row glides; at rest the divider is level. This contract
  records the gap and does not correct it.

### Allowed variation

- **AV1 - Rendering mode.** Data-driven mode generates sections, rows, and cells;
  children mode uses the caller-supplied composition without changing aggregate
  ownership.
- **AV2 - Repetition and content.** Column, Row, and Cell counts and caller-owned
  content may vary without creating new anatomy parts.
- **AV3 - Optional parts.** Header section, Footer section, default EmptyState,
  Sort, Selection, and Expansion parts may be absent according to columns,
  rendering mode, plugin configuration, data, and row eligibility. The Sort
  indicator glyph and the Expansion glyph are also absent when their icon slot
  resolves to no icon (FR5, FR7). Group header rows, with their Group header
  cells and Group filler cells, are present only while a resolved column lists
  a group (FR28).
- **AV4 - Delegated rendering.** CheckboxInput, Indicator, Icon, and EmptyState
  may change internal element shape while preserving their own public contracts.
- **AV5 - Module participation.** Any named module may omit transform phases it does
  not need. Unknown/custom plugin names remain valid and follow the shared fallback
  ordering without acquiring module-local semantics here.

### Representative states

| State                       | Required invariant                                                                                                                                                                                                                                                                         | Allowed variation                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Data-driven rows            | Scroll region contains Table, Header when columns exist, and Body; one Row with Cells per item without windowing, or only FR18's mounted plan with windowing.                                                                                                                              | Counts, values, density, dividers, and cell content.                                                                           |
| Width-less explicit columns | Every omitted-width column remains equally flexible above a 60px floor; combined floors trigger the existing Scroll region only when they no longer fit.                                                                                                                                   | Row values, header nodes, sorting/filtering, virtualization, loading or empty rows, direction, and responsive container width. |
| Empty data                  | Default EmptyState is present unless replaced/disabled, FR22 suppresses it during admitted initial loading, or FR27's placeholder rows take its row's place; ordinary empty output resumes on completion.                                                                                  | Caller replacement content or no empty state.                                                                                  |
| Loading with no rows        | `useTableLoadingState`'s placeholder rows fill the Body under the header, hidden from assistive technology, and the table is busy (FR27).                                                                                                                                                  | Placeholder row count and column count.                                                                                        |
| Pending or failed rows      | A pending or suspended cell shows the placeholder inside its own cell; a row whose cell throws shows one error cell across its columns, keeping its row element (FR27).                                                                                                                    | Which cells and rows are pending or failed, and caller error content.                                                          |
| Children mode               | Caller-supplied sections are passed directly to Table.                                                                                                                                                                                                                                     | Header, Body, and Footer section presence and content.                                                                         |
| Sortable column             | Column header cell contains the Sort control and, unless the `table-sort-indicator` slot resolves to no icon (FR5), the Sort indicator glyph.                                                                                                                                              | Direction and conditional multi-sort priority.                                                                                 |
| Selectable rows             | Selection controls occupy generated header and body cells; in single mode a radio occupies each selectable body cell and the header cell holds no control.                                                                                                                                 | Checked, indeterminate, disabled, or absent per row; a radio is checked, unchecked, disabled, or absent.                       |
| Expandable row              | Expansion control occupies a generated Cell and, unless the `table-row-expand` slot resolves to no icon (FR7), holds the Expansion glyph; open state adds the detail panel after its row using the expansion plugin's captured column count, plus the filler track when it renders (FR34). | Expanded state, caller detail content, and later plugin column transforms.                                                     |
| Grouped columns             | One group header row per level above the column header row; each run of columns that shares a group at a level has one Group header cell, and each run without a group has one Group filler cell (FR28-FR31).                                                                              | Levels, group spans, pinned parts, windowed parts, and caller headers.                                                         |
| Multiple plugins            | Built-in styling runs first, then named plugins compose in the resolved order; later transforms receive earlier results.                                                                                                                                                                   | Supported transform subset, custom names, and omitted phases.                                                                  |

### Transformation and precedence order

- **ORD1 - Plugin array.** Built-in plugins precede named consumer plugins. Known
  names sort by the canonical list; unknown/custom names retain record insertion
  order after the known set.
- **ORD2 - Sequential transforms.** Each non-context phase reduces over that array
  from first to last. A later plugin receives the earlier accumulated value.
- **ORD3 - Render phases.** Column transforms complete before element transforms;
  element transforms run at the table, header, body, and scroll-wrapper render
  points. Context transforms run from last to first so array priority and provider
  nesting agree: the first plugin is outermost.
- **ORD4 - Module boundary.** Module records may rely on this protocol and state the
  transforms they contribute, but they do not redefine aggregate phase or
  named-plugin ordering.

- **ORD5 - Opt-in preparation.** Resolve declared row-model/whole-row admission and
  canonical identity, consume stable render-state sources, and prepare the logical
  window/gap plan before section/cell construction. Row/cell contexts derive from
  that same plan; wrapper chrome does not privately slice already-built rows.
- **ORD6 - Empty/loading and focus.** FR22 gates effective loading by admitted mode,
  replaces only the default initial empty message, and keeps exhaustion focus
  return with the existing command/Scroll-region owner.
- **ORD7 - Fallbacks.** Placeholder rows replace the empty-state row while they
  show. Inside a product row, the row's error boundary encloses the cells and each
  cell's placeholder boundary encloses that cell's content, so a pending cell
  never fails its row and a throwing cell never leaves a half-rendered row (FR27).

### Performance and resources

- **PR1 - Stable plugin array.** Table reuses the resolved plugin array while the
  built-in array and named plugin values are referentially unchanged, including
  when the caller recreates the containing record.
- **PR2 - Module ownership.** Each module owns any stronger render, allocation,
  listener, observer, or initialization constraint created by its transforms.
  Table owns the common array/transform pipeline, opt-in O(N) canonical-identity
  validation on data/key changes, the pre-cell mounted render plan, and its one
  shared viewport/content observation and bounded pending frame. A current-window
  scroll performs no O(N) identity pass. The virtualization module's PR budgets
  constrain its use of that parent path; stronger independent module work remains
  with that module.
- **PR3 - Static width resolution.** Explicit-column floors resolve in the existing
  O(column count) pass without DOM measurement, observers, extra render passes, or
  dependence on row values. The server and client therefore derive the same inline
  width styles from the same column definitions. FR13's windowed row-position floor
  is the one exception: server output and the first client render use the authored
  width, and Table measures the floor in its first client layout pass and again
  whenever the logical row count or the column's font or padding changes, before a
  wider position paints.

- **PR4 - Fallback cost.** A Table without FR26's hooks renders no boundary,
  placeholder or extra store subscription. The cell placeholder adds one suspense
  boundary per mounted body cell of a data column
  (`module:Table/useTableCellPlaceholder` FR2), the error boundary one boundary per mounted
  product row, and placeholder rows at most the loading module's row cap.

## Accessibility contract

The Scroll region is named as a `group`. By default, inline is its applicable
axis; a bounded block size (FR33), or a rows capability in data mode, alone or
beside one columns capability, makes inline and block applicable, whether the
rows window or fall back to full rendering (FR19). The default
viewport is a sequential keyboard stop while at least one applicable axis can
scroll, so fitting columns never hide a block-scrolling Table's Arrow/Page
scrolling path. A fitting viewport has no default sequential stop. Explicit
scroll-wrapper accessibility props remain authoritative, and removing overflow
does not move or blur existing focus. Effective inline overflow contains
overscroll; block chaining remains allowed. On focused-command or virtual-row
removal, the shared focus owner may use temporary programmatic-only focusability
as FR22 specifies without adding a lasting tab stop or stealing caller-moved
focus. FR27's placeholder rows are hidden from assistive technology. A pending
cell and a failed row stay readable, each through its module's own contract. Native Table structure, header scope, sort/selection/expansion semantics
remain independently owned; the shared pipeline never confers correctness on a
module's output. A Group header cell carries `scope="col"` and a `colSpan`, so
it heads each column it spans, and every group header row counts as a header
row in the table's row metadata (FR30).

An active `module:Table/useTableGrid` (its FR1) replaces the native table role
with `grid` for a flat table and owns its body-row focus and keys; the Scroll
region rule above is unchanged.

## Design relationships

| Anatomy or state      | Design requirement                                                                                                                                                                                                                       | Representation authority       | Hierarchy role | Component contract      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------- | ----------------------- |
| Table                 | Groups the semantic table structure.                                                                                                                                                                                                     | Current source and public docs | Supporting     | FR1-FR4                 |
| Scroll region         | Provides keyboard-reachable overflow on applicable axes; inline normally, inline and block when the Table's block size is bounded (FR33) or a data-mode Table is given a rows capability, alone or beside one columns capability (FR19). | Current source and public docs | Supporting     | FR1, FR4                |
| Header section        | Groups Column header cells separately from body data; sticks at the block start of the nearest scrolling ancestor (FR35).                                                                                                                | Current source and public docs | Supporting     | FR2-FR4, FR35           |
| Column header cell    | Identifies one column and hosts optional header controls.                                                                                                                                                                                | Current source and public docs | Prominent      | FR2-FR6                 |
| Group header cell     | Names a group of adjacent columns above their Column header cells.                                                                                                                                                                       | `component:Table/DEC-9`        | Prominent      | FR28-FR31               |
| Group filler cell     | Keeps a group header row's shape above columns without a group at that level; holds no content.                                                                                                                                          | `component:Table/DEC-9`        | Supporting     | FR28-FR31               |
| Sort control          | Activates sorting for one sortable column.                                                                                                                                                                                               | Current source and public docs | Prominent      | FR5                     |
| Sort indicator glyph  | Shows the current sort direction through Icon; absent when the `table-sort-indicator` slot resolves to no icon.                                                                                                                          | `component:Icon`               | Supporting     | FR5                     |
| Sort priority         | Shows a column's position in active multi-sort order.                                                                                                                                                                                    | Current source and public docs | Supporting     | FR5                     |
| Selection control     | Selects all eligible rows or one eligible row through CheckboxInput, in multiple mode (FR6).                                                                                                                                             | `component:CheckboxInput`      | Prominent      | FR6                     |
| Body section          | Groups data, empty-state, placeholder, and expanded-detail rows.                                                                                                                                                                         | Current source and public docs | Supporting     | FR2-FR4, FR7, FR8, FR27 |
| Placeholder row       | Shows a Skeleton line in each mounted column, hidden from assistive technology, while the first rows load.                                                                                                                               | `component:Skeleton`           | Supporting     | FR27                    |
| Row                   | Groups standard header, body, or footer cells.                                                                                                                                                                                           | Current source and public docs | Supporting     | FR2-FR4, FR6            |
| Cell                  | Contains one value or caller-provided content in a standard body or footer row.                                                                                                                                                          | Current source and public docs | Prominent      | FR2-FR4, FR6, FR7       |
| Default empty state   | Communicates that the current data array has no rows through EmptyState.                                                                                                                                                                 | `component:EmptyState`         | Prominent      | FR8                     |
| Expansion control     | Expands or collapses one eligible row.                                                                                                                                                                                                   | Current source and public docs | Prominent      | FR7                     |
| Expansion glyph       | Shows the current expansion direction through Icon; absent when the `table-row-expand` slot resolves to no icon.                                                                                                                         | `component:Icon`               | Supporting     | FR7                     |
| Expanded detail panel | Presents caller-provided detail content in a spanning row below the expanded row.                                                                                                                                                        | Current source and public docs | Prominent      | FR7                     |
| Footer section        | Groups caller-supplied summary or total rows below the body.                                                                                                                                                                             | Current source and public docs | Supporting     | FR3, FR4                |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Table": {"target": "table"},
  "Scroll region": {"target": "table-scroll-wrapper"},
  "Header section": {"target": "table-header"},
  "Column header cell": {"target": "table-header-cell"},
  "Sort control": {"inherits": "table-header-cell"},
  "Sort indicator glyph": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Sort priority": {
    "none": {
      "reason": "unsettled: The multi-sort rank has no direct public target and uses a component-owned accent style; future exposure still needs an owner decision"
    }
  },
  "Selection control": {
    "delegatesTo": {
      "owner": "component:CheckboxInput",
      "target": "checkbox-input"
    }
  },
  "Body section": {"target": "table-body"},
  "Row": {"target": "table-row"},
  "Cell": {"target": "table-cell"},
  "Default empty state": {
    "delegatesTo": {"owner": "component:EmptyState", "target": "empty-state"}
  },
  "Expansion control": {
    "none": {
      "reason": "unsettled: The expansion button has no direct public target and uses component-owned styles; future exposure still needs an owner decision"
    }
  },
  "Expansion glyph": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Expanded detail panel": {
    "none": {
      "reason": "reachability-gap: The plugin renders its detail row and cell as raw elements, so the current table-row and table-cell targets do not reach the panel wrapper"
    }
  },
  "Footer section": {"target": "table-footer"}
}
```

The exact map records all eight canonical Table targets once. TableHeader,
TableBody, TableFooter, TableRow, TableCell, and TableHeaderCell retain direct docs
linked by `subComponentOf: 'Table'`; they do not need independent component specs
for this aggregate ownership. A Group header cell inherits `table-header-cell`,
and a Group filler cell has no target, because it holds no content (FR29).

## Family and system relationships

- `architecture:component-theming-surface` owns anatomy qualification, exact
  target mapping, delegation, inheritance, factual `none` classifications, and
  canonical target naming.
- `architecture:container-padding` owns the inherited inset protocol consumed by
  the Scroll region and Cell edge compensation. This container-system
  participation does not make Table a structural member of
  `family:layout-regions`.
- `architecture:interaction-modality` owns shared keyboard and pointer modality;
  Table and its plugins retain their current local interactions.
- `spec:AST-105` and FR15 retain the independently approved row-expansion animatedLayout decision.
- `architecture:public-component-api` owns stable public compatibility. Table's
  additions are optional transform context, the `rowModel`, `wholeRowOwner` and
  `renderState` plugin fields, the optional `TableColumn.headerGroups` field
  with its `useTableHeaderGroups` plugin, and the atomic data-mode windowing
  opt-in; ordinary Table callers do not acquire new required fields.
- `module:Table/useTableGrid` owns the grid role, roving body-row focus and key
  model of a flat table. It adds no protocol field and claims no whole-row
  owner; Table owns only its admission (FR17, FR18) and ordering (FR9).
- `module:Table/useTableRowStatus` owns the row-status module's API, generated
  anatomy, resolution and warning precedence, accessibility, performance,
  migration, and evidence. Table owns only the shared plugin protocol and its
  aggregate composition order.

## Verification map

| Contract               | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Representative states                                                                                                                                                                                                                                                                                                                                                         | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Audit section               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| FR1-FR3                | `Table.test.tsx` render, structure, fit/overflow transitions, children-mode, section, and target assertions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Fitting and inline-overflowing data-driven tables, empty data, and children composition                                                                                                                                                                                                                                                                                       | Removing Table, Scroll region, observed content box, conditional keyboard access, or effective-axis containment fails existing role, structure, state, class, style, or prop-forwarding assertions; Row and Cell are conditional on rendered data or caller composition. Evidence gap: FR2's column `header` rule (the `key` fallback only when `header` is omitted, `null`, or `undefined`, so `header: ''` renders a blank header) is source-inspected; no test passes `header: ''`.                                                                                               | `audit:Table/anatomy`       |
| FR4                    | CLI discovery and API target tests plus source inspection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Direct member docs and unfiltered/scoped target output                                                                                                                                                                                                                                                                                                                        | Duplicating a parent/member target or changing the canonical owner fails parent-aware discovery assertions; section target placement remains source-inspected.                                                                                                                                                                                                                                                                                                                                                                                                                       | `audit:Table/theming`       |
| FR5                    | `plugins/sortable/useTableSortable.test.tsx`; the sort module contract (`plugins/sortable/__tests__/useTableSortable.a11y.ts`, self-tested by `useTableSortable.a11y.test.tsx`), which the Table binding composes onto the base Table contract for its sorted state (`__tests__/Table.a11y.test.tsx`, `__tests__/Table.a11y.chromium.spec.ts`); plus source inspection; for the icon slot, a `useTableSortable.test.tsx` slot suite, a real-browser check that a larger glyph keeps the Sort control's and header row's height and that a hidden glyph leaves no gap, and the slot inventory test | Unsorted, ascending, descending, and multi-sort; the theme slot unset, a slot function, `null`, and a size request                                                                                                                                                                                                                                                            | Removing the Sort control, conditional priority, or ARIA state fails existing assertions. Removing the Sort indicator glyph does not currently fail a focused test; glyph presence and delegated Icon target placement remain source-inspected. For the icon slot, drawing the wrong fallback for a direction, ignoring the theme slot or its direction, letting `null` remove the control or its sorting, or a size request that grows the Sort control or the header row fails.                                                                                                    | `audit:Table/anatomy`       |
| FR6                    | `plugins/selection/useTableSelection.test.tsx`, `plugins/selection/useTableSelection.single.test.tsx`, `__tests__/TableSingleSelection.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                     | Select all, individual, disabled, and non-selectable; single mode: a radio per selectable row, no header control, a replacing choice, a chosen disabled row, radio-group arrows onto a focusable disabled radio, two controlled keys                                                                                                                                          | Removing header/body Selection controls or row selection state fails existing structure, label, interaction, and ARIA assertions; delegated CheckboxInput target placement remains source-inspected. In single mode, a checkbox, a natively disabled radio, a disabled radio an arrow key chooses, a header control, two chosen rows, a radio outside the group, a called select-all callback, or a missing diagnostic fails.                                                                                                                                                        | `audit:Table/anatomy`       |
| FR7                    | `plugins/rowExpansion/useTableRowExpansion.test.tsx` plus source inspection; for the icon slot, a `useTableRowExpansion.test.tsx` slot suite and the slot inventory test                                                                                                                                                                                                                                                                                                                                                                                                                          | Collapsed, expanded, and non-expandable rows; the theme slot unset, a slot function, `null`, and a size request                                                                                                                                                                                                                                                               | Removing the Expansion control, conditional detail panel, captured-count `colSpan` (with the filler track, FR34), or ARIA state fails existing assertions in the covered plugin order; later column transforms, delegated Icon target placement, and untargeted panel wrappers remain source-inspected. For the icon slot, ignoring the theme slot or its `expanded` state, dropping the turn, or letting `null` remove the control, its name, or its toggling fails.                                                                                                                | `audit:Table/anatomy`       |
| FR8                    | `Table.test.tsx` empty-state suite plus EmptyState public target metadata                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Default, custom, disabled, and non-empty                                                                                                                                                                                                                                                                                                                                      | Removing conditional empty behavior fails existing assertions; default EmptyState delegation remains source-inspected.                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `audit:Table/anatomy`       |
| FR9-FR11               | `Table.test.tsx`, `types.ts`, `BaseTable.tsx`, and `useBaseTablePlugins.ts`; `useTableColumnResize.test.tsx` "the handle never adds to its column header\'s name (AR1)" and `TableColumnResizeName.a11y.chromium.spec.ts` for the `overlay` slot\'s name                                                                                                                                                                                                                                                                                                                                          | Built-in plus known and custom named plugins; every transform phase                                                                                                                                                                                                                                                                                                           | Sequential composition, base-before-user behavior, transform application, and slot output have focused coverage; complete known-name sorting, phase order, exception continuation, and context nesting remain source-inspected.                                                                                                                                                                                                                                                                                                                                                      | `audit:Table/plugins`       |
| FR12, PR1              | `Table.perf.test.tsx` and `internByIdentity.test.ts`, plus `useBaseTablePlugins.ts` and `internByIdentity.ts` source inspection                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Same plugin references, recreated record, and changed plugin value                                                                                                                                                                                                                                                                                                            | Unchanged plugin values must preserve the resolved array and representative no-op row-update budgets; focused named-record identity coverage remains partial.                                                                                                                                                                                                                                                                                                                                                                                                                        | `audit:Table/performance`   |
| FR13, PR3              | `Table.test.tsx`, `plugins/columnResize/useTableColumnResize.test.tsx`, `plugins/stickyColumns/useTableStickyColumns.test.tsx`, and `Table.stories.tsx` ResponsiveScroll play assertions; for the windowed row-position floor, `plugins/rowIndex/useTableRowIndex.test.tsx` and a real-browser windowing check, including an append from 999 to 1,000 rows while scrolled to the end, re-measurement after a font, theme, density or host-inset change, and a pinned column after a widened row-number column keeping its inline start at the end of the columns before it (an overlap fails)     | Width-less columns with empty, short, and long-token rows; mixed explicit widths; pinned columns; narrow and fitting containers; windowed numbering at each density's first 48px overflow: compact row 10,000, balanced row 1,000, spacious row 100                                                                                                                           | Removing the 60px floor, deriving it from row content, changing explicit width semantics, desynchronizing resize bounds or sticky offsets, or preventing the existing Scroll region from activating fails focused unit or real-browser geometry assertions. A windowed number column that clips a number, falls back when a longer number mounts or its font or padding changes (host inset included), or narrows below its authored width, or an unwindowed one that widens, fails.                                                                                                 | `audit:Table/layout`        |
| FR24                   | `TableHeaderCell.test.tsx` (a header cell carries the zero width cap under `truncate` and none under `wrap`) and the `ChildrenModeNarrow` story play assertions in real Chromium                                                                                                                                                                                                                                                                                                                                                                                                                  | A six-column children-mode table in a 320px box; the same table under `truncate`; a fitting children-mode table                                                                                                                                                                                                                                                               | A wrapping children-mode table that squeezes into its box, breaks a word that fits its column, or cuts a heading, or a truncating one that grows past its box, fails                                                                                                                                                                                                                                                                                                                                                                                                                 | `audit:Table/layout`        |
| FR25                   | `Table.test.tsx` `defaultCellRenderer` suite (an Invalid Date and `null` render as an empty cell; a valid Date renders its ISO text; `isInvalidDate` tells them apart) and `plugins/sortable/useTableSortableState.test.tsx` NaN, null and Invalid Date suites                                                                                                                                                                                                                                                                                                                                    | An Invalid Date, `null` and a valid Date in a default-rendered column; the same values sorted ascending and descending                                                                                                                                                                                                                                                        | A default cell that throws or shows text for an Invalid Date, or a sort that throws or places an Invalid Date anywhere but with the missing values, fails                                                                                                                                                                                                                                                                                                                                                                                                                            | `audit:Table/plugins`       |
| FR26, FR27, ORD7, PR4  | Table tests of placeholder rows, a suspending and a throwing cell under each hook and both together, a children-mode Table, a second declaration and a Table without the hooks, plus the three module verification maps                                                                                                                                                                                                                                                                                                                                                                           | Empty and loaded data, column windowing, pinned columns, selection                                                                                                                                                                                                                                                                                                            | A boundary that escapes its cell or row, a placeholder in the accessibility tree, or any output change without the hooks fails                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `audit:Table/plugins`       |
| FR28-FR31              | `TableHeaderGroups.test.tsx`, with pinned (`useTableStickyColumns`) and column-windowed (`useTableColumnsVirtualization`) cases; a real-browser check of a grouped, pinned and column-windowed table in both directions                                                                                                                                                                                                                                                                                                                                                                           | Two and three levels; shorter lists; a hidden and a moved column; a run across a pinned edge; a part over two end-pinned columns; a windowed run that a spacer divides; sorting and selection beside groups; groups without the plugin                                                                                                                                        | A group cell that spans the wrong columns, shows a later column's header, joins columns whose outer groups differ, loses its `scope` or span, or takes a Sort control fails; so does a Column header cell outside the column header row, a header row count without the group rows, a pinned part that scrolls or sticks at the wrong offset, or a windowed group row whose cells do not line up with the column header row, or group rows without the plugin                                                                                                                        | `audit:Table/anatomy`       |
| FR33, FR34             | Real-browser check: a 200-row Table as a flex item and as a grid item in a parent with a definite height, and in a block container with a definite height: row-windowed as its only child, row-windowed beside a sibling, and without row windowing, with and without sticky columns, scrolled on both axes; a Table with column resize after every column is resized narrower than its viewport                                                                                                                                                                                                  | Bounded and unbounded block size, through flex, grid and block parents, the block parent row-windowed alone, row-windowed beside a sibling (the Scroll region equals the container's height), and without row windowing; sticky columns on and off; filler present and absent, including a remount with restored `columnWidths`; an expanded row with the filler; LTR and RTL | The header row scrolls out of view in a bounded Table, an unbounded Table, or a Table without row windowing in a block container, gains its own block scrolling, a row-windowed Table in a sized block container, alone or beside a sibling, stops taking the container's height, a second scroll region appears, a Table without column resize, or one whose `columnWidths` holds no width for the last column, gains a filler, restored widths stretch after a remount, or a filler cell is announced, focusable, counted in `aria-colcount`, or left out of a detail panel's span | `audit:Table/layout`        |
| FR35                   | Real-browser check of a 200-row Table in three scroll contexts: bounded as a flex item in a sized parent (its own Scroll region), unbounded in a fixed-height scrolling container, and unbounded in a scrolling page; each scrolled on the block axis with fitting columns and with columns wider than the box                                                                                                                                                                                                                                                                                    | Own region, ancestor container and page; fitting and inline-overflowing columns; sticky columns on and off; one and two header rows; LTR and RTL                                                                                                                                                                                                                              | In a context FR35 covers, the header row leaves view while the Table's rows pass under the scroller's block-start edge, a fitting Scroll region is a scroll container, the header stays in view after the Table's last row passes, rows paint over the stuck header, a pinned header cell loses its inline place, or a script writes the header's position                                                                                                                                                                                                                           | `audit:Table/layout`        |
| FR14                   | `__tests__/TableRowGlide.a11y.browser.spec.ts` screenshot checks of the divider mid-glide, in pinned columns, and under an open detail panel; `plugins/rowExpansion/useTableRowExpansion.glide.test.tsx` for the divider an open panel carries                                                                                                                                                                                                                                                                                                                                                    | a theme with a custom divider colour; an app override of a row's border; both mid-glide and on a pinned cell; an open detail panel's divider under the same theme and override                                                                                                                                                                                                | a divider whose width, style or colour differs from the row's border, or that drops a theme or app override, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `audit:Table/theming`       |
| FR15                   | `plugins/rowExpansion/useTableRowExpansion.glide.test.tsx` and `__tests__/TableRowGlide.a11y.browser.spec.ts`: row expansion with and without `animatedLayout`, plus source inspection of the panel's entrance and its hide on close                                                                                                                                                                                                                                                                                                                                                              | open and close with the handle; without it; reduced motion under a coarse and a fine pointer; a glyph turn beside the glide; a `dividers="grid"` and a `dividers="columns"` table with the option; a muted panel mid-open                                                                                                                                                     | rows that jump with the handle in a table without column lines, a closing panel that animates or leaves its space empty before the rows arrive, a panel and rows on different motion, a glyph on its own timing beside the glide, travel under reduced motion, or any motion without the handle a table with column lines that glides or animates its panel, or one whose glyph does not keep its own turn, fails                                                                                                                                                                    | `audit:Table/plugins`       |
| Accessibility contract | `__tests__/Table.a11y.test.tsx` and `__tests__/Table.a11y.chromium.spec.ts` bind Table to the base Table contract (`internal/a11y-spec`), composing each module's contract only for the states rendered with that module: the sort module contract (`plugins/sortable/__tests__/useTableSortable.a11y.ts`) for the sorted state; `__tests__/TableScroll.a11y.chromium.spec.ts` keeps the Scroll region evidence                                                                                                                                                                                   | Labelled data-driven, sorted descending, composed RTL with row headers, and empty data                                                                                                                                                                                                                                                                                        | Losing the table role or declared name, row, header, or cell roles, or a part leaving its row or the table, fails the base binding; a missing or stale `aria-sort` fails the composed sort module contract.                                                                                                                                                                                                                                                                                                                                                                          | `audit:Table/accessibility` |
| FR17 transform context | `TableRowContext.test.tsx` and `plugins/rowIndex/useTableRowIndex.test.tsx`: row, cell and scroll-wrapper contexts, row-model admission, read-tracked re-rendering, and row numbering from the context                                                                                                                                                                                                                                                                                                                                                                                            | Keys with and without `idKey`; flat, undeclared and declared row models; a re-sort with and without an index read; an appended row with a count read; numbering after a re-sort without `data`                                                                                                                                                                                | A missing or mutable context, a renumbered or stale index, a moved row re-rendered for a plugin that never reads its index, or numbering from a data lookup fails                                                                                                                                                                                                                                                                                                                                                                                                                    | `audit:Table/plugins`       |
| FR16-FR22              | Pending parent protocol, render-count, API-compile, lifecycle and browser tests plus the module verification maps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Canonical type/key collisions; first-party flat declarations and diagnostic full-render fallbacks; invalid/unknown modes; both owner orders; optional context arities; full/empty/loading/windowed data; pinned paint; native focus and no-op frames                                                                                                                          | A second key/offset/renderer, order-selected owner, full cell work before slicing, stale source/ref, empty-loading contradiction, removed focus destination, or a rows fallback that drops the parent-sized box or roots loading inside it fails                                                                                                                                                                                                                                                                                                                                     | `audit:Table/plugins`       |
| Module backlink        | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Active parent and colocated module record                                                                                                                                                                                                                                                                                                                                     | A missing, duplicate, mis-parented, wrong-kind, misnamed, or undiscovered module record fails knowledge validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `audit:Table/modules`       |
| Theming anatomy map    | `scripts/check-knowledge.mjs`, `themingTargets.test.ts`, and CLI parent-aware target discovery tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Canonical anatomy and eight current targets                                                                                                                                                                                                                                                                                                                                   | Missing, extra, duplicated, prefixed, stale, or independently owned member mappings fail repository validation or discovery coverage.                                                                                                                                                                                                                                                                                                                                                                                                                                                | `audit:Table/theming`       |

## Decision log

### DEC-1 — Table adopts the shared scroll behavior on its owned viewport

**Reference:** `component:Table/DEC-1`
**Decider:** `cixzhang`, 2026-09-20

Table uses `useScrollableArea` on its existing Scroll region with a private observed
content box. Inline overflow remains native and keyboard reachable. Containment is
active only while that axis can scroll, so a fitting Table does not create a dead
scroll zone for an ancestor. This keeps one Table-owned viewport and adds no public
prop or parallel overflow detector.

### DEC-2 — Width-less explicit columns use a compact static floor

**Reference:** `component:Table/DEC-2`
**Decider:** `cixzhang`, 2026-10-07

A data-driven column with omitted `width` resolves as one flexible share with a
60px minimum. The floor is configured per column: `proportional(value,
{minWidth})` sets that column's floor, and `proportional()` without `minWidth`
keeps its 120px default. Resolution uses only column definitions, so pagination,
sorting, filtering, virtualization, empty and loading states, SSR, and hydration
cannot change any floor. One exception applies while `Table.virtualization`
windows a table: a recognized row-index cell consumer, such as the
`useTableRowIndex` column, keeps at least its authored width and widens to fit the
last position, the logical row count, in the column's own font and padding at the
active density. Table measures that width in its first client layout pass and
again whenever the logical row count or the column's font or padding changes,
before a wider position paints, because windowing must never clip a mounted
position or fall back to full rendering mid-scroll; unwindowed tables keep the
authored width. Rejected: deriving the floor from rendered or sampled content,
because it shifts with data and view state.

### DEC-3 — A drawn divider keeps the row border's source

**Reference:** `component:Table/DEC-3`
**Decider:** `cixzhang`, `2026-10-26`

A divider drawn in place of the real border, during a row glide or in a
pinned column, reads the row border's width, style and colour, from theme tokens and app overrides alike, so a
themed or customized table looks the same while rows move and where columns
are pinned.

Rejected: a drawn divider with its own fixed look.

### DEC-4 - Canonical identity and declared row ownership

**Reference:** `component:Table/DEC-4`
**Decider:** `humbertovirtudes`, `2026-11-03`

Identity, rendering mode and row classification are parent facts. Opt-in activation
and windowing consume one validated canonical key and immutable context; they do
not derive another key or use plugin names/private data prefixes to classify rows.
Type-tagged internal reconciliation keys preserve distinct valid canonical types.
Whole-row owners declare intent and conflicts neutralize activation independently
of insertion order, while non-owning handlers retain cancellation and side effects.
Legacy rendering is unchanged without these capabilities.

Rejected: inferring action ownership from arbitrary callback code or adding a second product-key extractor.

### DEC-5 - Window planning, logical positions and viewport stay in Table

**Reference:** `component:Table/DEC-5`
**Decider:** `humbertovirtudes`, `2026-11-03`

Table consumes the geometry-only virtualization capability with its complete data,
identity and columns. Admission and logical render planning happen before cells are
constructed; BaseTable remains the single native renderer. Context, full-table
positions, logical appearance and shared viewport/resize ownership are one parent
protocol. Fixed-height opt-in uses constrained truncation and full-render fallback
rather than clipping arbitrary content or silently altering legacy pagination.
The same coordinated row-paint path preserves selection and activation in either
update order.

Rejected: wrapper-only slicing, caller-spread data/offset bundles or a parallel Table/scroll renderer.

### DEC-6 — Children-mode wrapping columns follow their content

**Reference:** `component:Table/DEC-6`
**Decider:** `josephfarina`, `2026-11-18`

A children-mode Table whose cells wrap sizes each column from its content and
scrolls in its Scroll region when the columns do not fit. A table composed by
hand is often the main content of a page on a phone, and equal shares of a
narrow box break words letter by letter and cut every heading. Content-sized
columns that follow the text are the usual table look on wide screens too.

Data-driven tables keep their released geometry: fixed layout sets their
widths from the column definitions (FR13), so cell content does not move them.
Tables under `textOverflow="truncate"` keep their columns within the box.

Rejected: keeping equal shares and asking callers to set widths, which leaves
the default path unreadable on phones; and fixing only Markdown's table part,
which leaves every other hand-composed table broken.

### DEC-7 — Single selection is a separate plugin hook over the selection internals

**Reference:** `component:Table/DEC-7`
**Decider:** pending

A table that lets a person choose exactly one row keeps the selection plugin's
store, row state, wash, theme state and selection toolbar.
`useTableSingleSelection` shares them with `useTableSelection` and changes only
the control; `useTableSelectionState`'s `selectionMode: 'single'` changes only
the set rule. A radio says "one of these" before anyone presses it, and a
native radio group gives one Tab stop and arrow-key choice without new key
handling. The radio control is its own import because it adds about 0.7 KB gzip,
more than the 0.3 KB an unused optional feature may add to a page that renders
Table with checkbox selection (`architecture:component-import-boundaries`
INV10). The state option is `selectionMode` because it sets how many rows the
selection holds; its values are the `single` and `multiple` of
ToggleButtonGroup's `type`. The radios are native, so under row windowing the
group holds the mounted rows, and for a controlled set the caller fills with
two keys the browser, not Table, decides which radio shows checked. A disabled
radio stays focusable, as the row checkbox does (`spec:AST-085` FR1).

Rejected: a `selectionMode` option on `useTableSelection`, which loads the
radio for every checkbox table. Rejected: a separate hook with its own store,
which duplicates the row paint and toolbar wiring. Rejected: a checkbox that
unchecks the others, which looks like it allows more than one choice.

### DEC-8 - Table renders the loading, cell and row fallbacks

**Reference:** `component:Table/DEC-8`
**Decider:** pending

Placeholder rows, a cell's placeholder and a row's error boundary each need a
place only Table controls: the Body before any row exists, the content inside a
cell element, and the cells inside a row element. Table renders them, and three
hooks declare them, so the fallbacks compose in one order and look the same
wherever they appear. The declarations stay private to those hooks because these
are the table's own states, not presentation a custom plugin adds. Rejected:
public `TablePlugin` fields for fallbacks, which would let two plugins own one
state.

### DEC-9 - Column header groups come from the column definitions

**Reference:** `component:Table/DEC-9`
**Decider:** pending

Each column lists the groups above it, and the `useTableHeaderGroups` plugin
turns the rows on. Table builds the group header rows from the final columns,
so a plugin that hides, moves or adds columns keeps the groups right without
knowing about them. Table renders the rows, so the group spans follow pinned
columns and column windowing. The plugin keeps the rows' code out of every
Table that does not use them (`architecture:component-import-boundaries`
INV10). Column header cells stay together in the bottom header
row, where the sort, selection, resize and filter plugins work, and a column
without a group gets an empty filler above it.

Rejected: a plugin phase that returns header rows, because every plugin that
changes columns would then have to change the groups too. Rejected: a Column
header cell that spans the group rows (`rowSpan`), because it moves that cell
out of the row that header plugins and header-row transforms change. Rejected:
nested column definitions, because every column transform reads a flat list.
Rejected: rows from the columns alone, because they add 0.7 KB gzip to every
Table page, over INV10's 0.3 KB allowance.

### DEC-11 - A bounded Table scrolls its rows in its own viewport

**Reference:** `component:Table/DEC-11`
**Decider:** `cixzhang`, `2026-11-21 06:27:44 PT`

A Table beside a toolbar, heading or pagination row in a sized pane keeps those
siblings in view only when the Table, not the pane, scrolls its rows. Table
already owns its viewport on both axes (DEC-5), and row windowing gives it the
height its parent gives it (FR19). Letting any Table whose block size is
bounded scroll in that viewport keeps its siblings in view without a second
scroller, and its header row sticks there (DEC-12).

Rejected: dropping Table's scroll wrapper so a caller's scroller hosts the
rows, which breaks Table's own viewport ownership.

### DEC-12 - The header row sticks to the nearest scrolling ancestor

**Reference:** `component:Table/DEC-12`
**Decider:** `cixzhang`, `2026-12-04 16:22 PT`

> I want tables headers to be able to stick to scrollable containers or even the page not just table body. We need the spec to account for these.

A person who scrolls a long table in a pane or a page loses the column headings
as surely as in a bounded Table. The Header section sticks to the nearest
scroll container on the block axis, which is the Table's own Scroll region only
when the Table scrolls its rows (FR33). A fitting Scroll region is not a scroll
container (`spec:AST-025` FR21), so native `position: sticky` reaches a
container or the page with no caller wiring and no script. Where a Table that
is not bounded scrolls its columns inline, CSS makes its Scroll region a scroll
container on both axes, and the header stays inside it (FR35 gap).

Rejected: an opt-in `hasStickyHeader` prop, which makes every caller wire a
behavior that every long table needs. Rejected: sticking only inside the
Table's own Scroll region, which leaves tables in panes and pages without their
headings. Rejected: a script that moves the header to follow an outer
scroller, which runs on every scroll frame and drifts from native scrolling.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, module-local API or
generated anatomy, plugin usage recipes, container-padding mechanics, shared
modality rules, current audit results, or implementation steps. It links to their
owners.
