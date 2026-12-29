---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableCellPlaceholder
authority: current
archive_reason: null
superseded_by: null
approved_by: humbertovirtudes
approved_at: 2026-11-29
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility, react-runtime]
verified_by:
  [
    packages/core/src/Table/plugins/cellPlaceholder/useTableCellPlaceholder.test.tsx,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [
    component:Skeleton,
    architecture:public-component-api,
    architecture:react-component-runtime,
    module:Table/useTableRowsVirtualization,
    module:Table/useTableTreeData,
    spec:AST-086,
  ]
---

# useTableCellPlaceholder module contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `useTableCellPlaceholder<T>({isPending?})` returns one `TablePlugin<T>`. `isPending(item, columnKey)` returns a boolean.                                                                  |
| Behavior                | A body cell of a data column (FR2) whose content suspends, or whose `isPending` returns true, shows the shared placeholder inside its own cell. The rest of the row and the Table render. |
| End-user impact         | A person sees the rows that are ready, with a placeholder only in each cell that is still loading, instead of a blank or suspended table.                                                 |
| Builder impact          | The caller marks pending cells or renders cells that suspend. No new burden for a Table without the hook.                                                                                 |
| Compatibility/readiness | Additive. Without the hook, a suspending cell suspends to the nearest boundary outside Table, as before.                                                                                  |
| Review checks           | Reject a placeholder that replaces the cell element or its plugin attributes, calls the renderer of a pending cell, announces, or suspends more than its own cell.                        |
| Governing rules         | `component:Table` FR26 and FR27 render the declaration, the shared placeholder cell and the fallback order.                                                                               |

This table is a review projection; the body below is authoritative.

## Intent

`useTableCellPlaceholder` lets a data-driven Table show rows whose values arrive
cell by cell. A cell that is still loading shows a placeholder, and the cells that
are ready show their values. The module owns which cells are pending and what a
pending or suspended cell shows. Table renders the boundary in each cell.

## Compatibility and migration

- Released default preserved: `yes`; a Table without the hook renders as before.
- Compatibility class: additive public hook.
- Migration decision: none; the hook is opt-in.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The public hook and its `isPending` option.
- What a pending or suspended cell shows and how it reads to assistive technology.

**Does not own / non-goals**

- Where the boundary sits, the shared placeholder cell and fallback order:
  `component:Table` FR26 and FR27.
- Placeholder rows while the Table has no rows: `module:Table/useTableLoadingState`.
- A cell that throws: `module:Table/useTableErrorBoundary`, or the nearest
  boundary outside Table.
- Fetching or caching cell values: the caller.

## Public API and concepts

### Inputs

<!-- prettier-ignore -->
| Input | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `config` | `UseTableCellPlaceholderConfig<T>` (optional) | `{}` | Whether to supply a pending-cell predicate or use suspense alone. | none | precedent: the optional options object of `useClipboard`, with the same `{}` default and Table options instead of clipboard options. |
| `isPending` | `(item: T, columnKey: string) => boolean` (optional) | none; content can still suspend | Which mounted body cells in data columns are still loading (FR2 and FR3). | returning callback | convention: API conventions, `is*` boolean predicate; FR3 decides when Table calls it. |

### Returns

| Member | Type             | Meaning                           |
| ------ | ---------------- | --------------------------------- |
| Value  | `TablePlugin<T>` | The plugin for Table's `plugins`. |

One mounted hook returns the same plugin until `isPending` changes identity
(FR1).

Effects: none outside the returned plugin; no cleanup is required.

### Concepts

| Concept        | Closed values or states | Meaning                                                                      | Default  | Owner                                  | Stability |
| -------------- | ----------------------- | ---------------------------------------------------------------------------- | -------- | -------------------------------------- | --------- |
| Pending cell   | Pending, ready          | `isPending(item, columnKey)` returns true while the cell's value is loading. | Ready    | Caller through this module             | Stable    |
| Suspended cell | Suspended, rendered     | The cell's content suspends while it renders.                                | Rendered | `module:Table/useTableCellPlaceholder` | Stable    |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Basis                                     | Draft review state |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------ |
| FR1 | One mounted hook returns one plugin whose identity changes only when `isPending` changes identity.                                                                                                                                                                                                                                                                                                                                                                                                                                     | `component:Table` FR12                    | settled            |
| FR2 | Each mounted body cell of a data column renders its content inside its own suspense boundary inside the cell element. A data column is one the caller passes in `columns`, or one Table generates from `data`; a column a plugin adds, such as the selection, expansion, row-number or row-status column, is never pending and renders as without the hook. While the content suspends, the cell shows the shared placeholder; the cell element keeps its attributes, plugin transforms and menu, and the other cells and rows render. | DEC-1; `component:Table` FR26 and FR27    | settled            |
| FR3 | `isPending(item, columnKey)` is called for each mounted body cell of a data column (FR2), with the column's `key`, and never for a column a plugin adds. When it returns true, the cell shows the shared placeholder and Table calls neither the column's `renderCell` nor the default renderer for that cell.                                                                                                                                                                                                                         | DEC-1                                     | settled            |
| FR4 | A pending or suspended cell holds the localized cell loading text, visually hidden, beside the hidden placeholder, so a person reading the cell with a screen reader hears it. The module announces nothing and adds no live region.                                                                                                                                                                                                                                                                                                   | `spec:AST-086` FR1 and FR8                | settled            |
| FR5 | The placeholder is one body text line tall, so a pending default cell keeps the row's height and row windowing stays admitted.                                                                                                                                                                                                                                                                                                                                                                                                         | `module:Table/useTableRowsVirtualization` | settled            |
| FR6 | When a cell's content throws, the error leaves the cell: `module:Table/useTableErrorBoundary` replaces the row, or the nearest boundary outside Table handles it.                                                                                                                                                                                                                                                                                                                                                                      | `component:Table` FR26 and FR27           | settled            |
| FR7 | The tree plugin's own renderer, whether in the original column or a copy, keeps its indent and expand control around a pending or suspended cell's placeholder. When a later plugin replaces that renderer, the cell shows the placeholder alone.                                                                                                                                                                                                                                                                                      | `module:Table/useTableTreeData`           | settled            |

### Transformation and precedence order

- **ORD1 — Pending first.** FR3 decides before the renderer runs; a pending cell
  never reaches FR2's suspense path.
- **ORD2 — Parent order.** `component:Table` FR26 and FR27 nest the cell boundary inside a
  row's error boundary and resolves a second cell-placeholder declaration.

### Performance and resources

- **PR1 — Per-cell cost.** The hook adds one suspense boundary per mounted body
  cell of a data column (FR2) and calls `isPending` once per such cell render. A
  Table without the hook pays neither.

## Accessibility contract

- **AR1 — Readable pending cells.** A pending or suspended cell exposes the
  localized loading text and hides its visual placeholder (FR4). The cell keeps its
  header association.

## Design relationships

| Anatomy or state | Design requirement                      | Representation authority | Module contract |
| ---------------- | --------------------------------------- | ------------------------ | --------------- |
| Pending cell     | `component:Table` FR27 placeholder cell | Prescribed               | FR2, FR3, FR5   |

## Parent and system relationships

- `component:Table` owns aggregate module protocol, ordering, and composition,
  the boundary placement and the shared placeholder cell (FR26, FR27).

## Verification map

| Contract | Verification                                        | Representative states                                                                            | Mutation or failure expectation                                                                    |
| -------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| FR1      | Hook test of plugin identity                        | Same and new `isPending`                                                                         | A plugin that changes identity on every render fails.                                              |
| FR2      | Table test with a cell that suspends, then resolves | One suspending cell beside ready cells; a pinned column; a context menu                          | A suspension that blanks the row or Table, or a cell that loses its attributes, fails.             |
| FR3      | Table test with a renderer spy                      | Pending default and `renderCell` columns; pending turned off                                     | A renderer called for a pending cell fails.                                                        |
| FR2-FR3  | Table test with plugin columns                      | Selection, expansion and row-number columns with an `isPending` that answers true for every cell | A placeholder over a checkbox, expand control or row number, or a call for a plugin column, fails. |
| FR4      | Accessibility-tree test and an announcement spy     | Pending and suspended cells                                                                      | A missing loading text, a visible placeholder in the tree or an announcement fails.                |
| FR5-FR6  | Windowed Table test; a throwing cell                | Pending default cells while rows window; a cell that throws with and without the row boundary    | A changed row height, a lost window or a swallowed error fails.                                    |
| FR7      | Tree Table test                                     | Original, copied and replaced tree renderers; pending and suspended cells                        | A kept renderer that loses controls, or a replacement that keeps them, fails.                      |

## Decision log

### DEC-1 — A placeholder lives inside the cell

**Reference:** `module:Table/useTableCellPlaceholder/DEC-1`
**Decider:** pending

The boundary sits inside the cell element, so a pending cell keeps its column
position, pinning, alignment, menu and header association, and only its content
changes. `isPending` covers values that arrive without suspending, so both data
styles show the same placeholder. Rejected: a boundary around the whole cell,
whose fallback cell would lose the attributes other plugins add.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent
protocol, boundary placement or the placeholder cell anatomy. It links to their
owners.
