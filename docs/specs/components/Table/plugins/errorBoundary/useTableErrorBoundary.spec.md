---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableErrorBoundary
authority: current
archive_reason: null
superseded_by: null
approved_by: humbertovirtudes
approved_at: 2026-11-29
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility, react-runtime]
verified_by:
  [
    packages/core/src/Table/plugins/errorBoundary/useTableErrorBoundary.test.tsx,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [
    component:Icon,
    architecture:public-component-api,
    architecture:react-component-runtime,
    module:Table/useTableRowsVirtualization,
    spec:AST-086,
  ]
---

# useTableErrorBoundary module contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `useTableErrorBoundary<T>({renderError?, onError?})` returns one `TablePlugin<T>`. `renderError(error, item)` returns a React node; `onError(error, item)` returns nothing. |
| Behavior                | When rendering a row's cells throws, that row shows one error cell across its columns; every other row renders. The row retries when its item or the columns change.        |
| End-user impact         | One bad row no longer blanks the whole Table: a person keeps working with the other rows and sees which row failed.                                                         |
| Builder impact          | The caller may replace the error content and report the error. No new burden for a Table without the hook.                                                                  |
| Compatibility/readiness | Additive. Without the hook, a throwing cell reaches the nearest boundary outside Table, as before.                                                                          |
| Review checks           | Reject an error that escapes a protected row, a failed row that loses its key or row attributes, a retry loop on every render, or an announcement per failed row.           |
| Governing rules         | `component:Table` FR26 and FR27 render the declaration and the fallback order; `component:Table` FR10 already isolates a throwing transform.                                |

This table is a review projection; the body below is authoritative.

## Intent

`useTableErrorBoundary` keeps a data-driven Table usable when one row cannot
render. The failing row shows an error in place of its cells, and the rest of the
Table renders. The module owns the error content, error reporting and when a
failed row tries again. Table places the boundary in each row.

## Compatibility and migration

- Released default preserved: `yes`; a Table without the hook renders as before.
- Compatibility class: additive public hook.
- Migration decision: none; the hook is opt-in.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The public hook, its `renderError` and `onError` options, the default error
  content and the retry rule.

**Does not own / non-goals**

- Where the boundary sits and fallback order: `component:Table` FR26 and FR27.
- A throwing transform: `component:Table` FR10 keeps the prior value.
- Errors outside rendering, such as event handlers and requests, and an expanded
  row's detail panel: the caller.
- A cell whose value is still loading: `module:Table/useTableCellPlaceholder`.

## Public API and concepts

### Inputs

<!-- prettier-ignore -->
| Input | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `config` | `UseTableErrorBoundaryConfig<T>` (optional) | `{}` | Whether to customize the error content or report row failures. | none | precedent: the optional options object of `useClipboard`, with the same `{}` default and Table options instead of clipboard options. |
| `renderError` | `(error: unknown, item: T) => ReactNode` (optional) | none; the row shows an error icon and localized text (FR4) | What a failed row shows in place of its cells. `null` leaves the cell empty; a throw shows the default (FR4). | returning callback | precedent: `useTableGroupedRows.renderGroupHeader`; both are optional renderers returning `ReactNode`. This one receives the error and row item, and defaults to error content instead of a group label and count. |
| `onError` | `(error: unknown, item: T) => void` (optional) | none; no caller report | Where to report each row failure after it commits (FR5). | none | precedent: `useSpeechRecognition.onError`, an optional failure report. This one reports a thrown value and a row item after the failed row commits, rather than a recognition error payload. |

### Returns

| Member | Type             | Meaning                           |
| ------ | ---------------- | --------------------------------- |
| Value  | `TablePlugin<T>` | The plugin for Table's `plugins`. |

One mounted hook returns the same plugin until `renderError` changes identity.
Changing `onError` does not replace the plugin. Table reads the callback from the
last committed render and calls it once after each failed row commits (FR1 and
FR5).

Effects: none outside the returned plugin; no cleanup is required.

### Concepts

| Concept       | Closed values or states | Meaning                                                             | Default                 | Owner                                | Stability |
| ------------- | ----------------------- | ------------------------------------------------------------------- | ----------------------- | ------------------------------------ | --------- |
| Row failure   | Rendered, failed        | Rendering one of the row's cells threw.                             | Rendered                | `module:Table/useTableErrorBoundary` | Stable    |
| Error content | Default, caller node    | What a failed row shows: `renderError(error, item)` or the default. | Icon and localized text | Caller through this module           | Stable    |
| Report        | Called once per failure | `onError(error, item)` receives each failure after it commits.      | None                    | Caller through this module           | Stable    |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                                                                                         | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | ------------------ |
| FR1 | One mounted hook returns one plugin whose identity changes only when `renderError` changes identity. Table calls the `onError` of the last committed render.                                                                                                                                                                                                                                                                                                                                                                   | `component:Table` FR12                                                                        | settled            |
| FR2 | Each product row renders its cells inside an error boundary inside the row element. When rendering any of the row's cells throws, including a cell that suspends and then throws, the row's cells are replaced by one cell that spans every mounted cell of the row and holds the error content. Other rows are unchanged.                                                                                                                                                                                                     | DEC-1; `component:Table` FR26 and FR27                                                        | settled            |
| FR3 | A failed row keeps its key, its position, its row attributes and the row state other plugins add to the row element. Controls that lived in its replaced cells are absent until the row renders again.                                                                                                                                                                                                                                                                                                                         | DEC-1                                                                                         | settled            |
| FR4 | The default error content is a decorative error icon and the localized row error text, on one body text line. When `renderError` is given, its result replaces the default content, and a `null` result leaves the error cell empty. While columns window, the error cell carries `aria-colindex` 1, as every mounted body cell carries its full-table position (`module:Table/useTableColumnsVirtualization` FR15). When `renderError` throws, the row shows the default content and Table reports that error in development. | DEC-2                                                                                         | settled            |
| FR5 | Table calls `onError(error, item)` once for each failure, after the failed row commits. A rerender of a failed row does not call it again.                                                                                                                                                                                                                                                                                                                                                                                     | `architecture:react-component-runtime`                                                        | settled            |
| FR6 | A failed row renders its cells again when its item is a different value or the Table's columns change. Otherwise it stays failed across rerenders.                                                                                                                                                                                                                                                                                                                                                                             | DEC-1                                                                                         | settled            |
| FR7 | The error content is ordinary row content. The module announces nothing and adds no live region.                                                                                                                                                                                                                                                                                                                                                                                                                               | DEC-2; `spec:AST-086` FR1                                                                     | settled            |
| FR8 | A row-state callback can throw for a row that row windowing keeps mounted, such as a selection column's `getRowLabel`, so a windowed Table can hold a failed row. That row keeps its logical position and row index. When it leaves the window and mounts again, it renders its cells again and reports again if it fails again. Error content taller than `rowHeight`, such as caller `renderError` content, grows the row. Table measures that row as `module:Table/useTableRowsVirtualization` FR17 describes.              | `module:Table/useTableRowsVirtualization` FR2; `module:Table/useTableRowsVirtualization` FR17 | settled            |

### Transformation and precedence order

- **ORD1 — Row boundary outermost.** A cell's placeholder boundary sits inside the
  row's error boundary, so a suspending cell shows its placeholder and a throwing
  cell fails its row (`component:Table` FR26 and FR27).
- **ORD2 — Transforms first.** Row and cell transforms run under
  `component:Table` FR10 before the boundary renders the cells.

### Performance and resources

- **PR1 — Per-row cost.** The hook adds one boundary per mounted product row. A
  Table without the hook pays nothing. A failed row does not retry on rerender
  (FR6).

## Accessibility contract

- **AR1 — Readable failure.** The error cell's text joins the row's content for
  browse mode and stays under the row's position; the icon is hidden from
  assistive technology (FR4).
- **AR2 — No announcement.** A failed row is not announced (FR7).

## Design relationships

| Anatomy or state | Design requirement           | Representation authority | Module contract |
| ---------------- | ---------------------------- | ------------------------ | --------------- |
| Failed row       | `component:Icon` error glyph | Prescribed               | FR2, FR4        |

## Parent and system relationships

- `component:Table` owns aggregate module protocol, ordering, and composition,
  and the boundary placement (FR26, FR27).

## Verification map

| Contract | Verification                                                | Representative states                                                                                | Mutation or failure expectation                                                          |
| -------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| FR1      | Hook test of plugin identity                                | Same and new `renderError`; new `onError`                                                            | A plugin that changes identity on every render, or a stale `onError`, fails.             |
| FR2-FR3  | Table test with one throwing row                            | Throwing `renderCell`; a cell that suspends then throws; selection, sticky columns and row windowing | An error that blanks the Table, a wrong span, or a lost key or row attribute fails.      |
| FR4      | Table test of default and caller content                    | Default content; `renderError`; a throwing `renderError`                                             | A missing default, an ignored `renderError`, or an escaping `renderError` error fails.   |
| FR5-FR6  | Table test with an `onError` spy and rerenders              | Rerender of a failed row; a new item; new columns; StrictMode                                        | A second report for one failure, or a retry on every render, fails.                      |
| FR7      | Accessibility-tree test and an announcement spy             | One and several failed rows                                                                          | A live region or an announcement fails.                                                  |
| FR8      | Windowed Table test with a throwing selection `getRowLabel` | A windowed Table with a selection column whose `getRowLabel` throws for one row                      | A failed row that ends windowing, loses its position or index, or escapes its row fails. |

## Decision log

### DEC-1 — Rows fail as a whole

**Reference:** `module:Table/useTableErrorBoundary/DEC-1`
**Decider:** pending

A row is the unit a person reads and acts on, so a row whose cell throws shows
one error and keeps its place, and a person can tell which record failed. It
retries when its data or columns change, which is when the result can differ.
Rejected: a boundary per cell, which shows a row with some values missing as if
it were complete.

### DEC-2 — A failed row is content, not a status message

**Reference:** `module:Table/useTableErrorBoundary/DEC-2`
**Decider:** pending

A row fails while the Table renders its data, often for many rows at once, so
announcing each failure would interrupt a person with messages about rows they
have not reached. The error stays readable where the row is.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent
protocol or boundary placement. It links to their owners.
