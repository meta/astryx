---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableLoadingState
authority: current
archive_reason: null
superseded_by: null
approved_by: humbertovirtudes
approved_at: 2026-11-29
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, accessibility]
verified_by:
  [
    packages/core/src/Table/plugins/loadingState/useTableLoadingState.test.tsx,
    packages/core/src/Table/TableFallbacks.test.tsx,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [component:Skeleton, architecture:public-component-api, spec:AST-086]
---

# useTableLoadingState module contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `useTableLoadingState<T>({isLoading, placeholderRowCount?})` returns one `TablePlugin<T>`. `isLoading` is a controlled boolean; `placeholderRowCount` is an integer from 1 to 50, default 5.              |
| Behavior                | While `isLoading` is true and the Table has no rows, the Body shows `placeholderRowCount` placeholder rows instead of the empty state. Rows that exist stay. The table is busy while `isLoading` is true. |
| End-user impact         | A person sees the table's shape while its first rows load, and a screen reader hears one loading announcement instead of "No data".                                                                       |
| Builder impact          | The caller owns fetching and `isLoading`. No new burden for a Table without the hook.                                                                                                                     |
| Compatibility/readiness | Additive. Without the hook, Table output is unchanged.                                                                                                                                                    |
| Review checks           | Reject placeholder rows that replace existing rows, carry row state or reach assistive technology; a second loading announcement; an empty-state message while loading.                                   |
| Governing rules         | `component:Table` FR26 and FR27 render the declaration and order the fallbacks; `spec:AST-086` FR2, FR6 and FR8 govern the announcement.                                                                  |

This table is a review projection; the body below is authoritative.

## Intent

`useTableLoadingState` shows that a data-driven Table is loading. Before rows
exist, the Table keeps its header and shows placeholder rows where the rows will
appear. The module owns the loading flag, the placeholder row count, the busy
state and the loading announcement. Table renders the placeholder rows.

## Compatibility and migration

- Released default preserved: `yes`; a Table without the hook renders as before.
- Compatibility class: additive public hook.
- Migration decision: none; the hook is opt-in.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The public hook, its `isLoading` and `placeholderRowCount` options and their invalid-value
  handling.
- When placeholder rows show, how many, the busy state and the loading
  announcement.

**Does not own / non-goals**

- Placeholder row anatomy, the shared placeholder cell, fallback order and
  children-mode handling: `component:Table` FR26 and FR27.
- Fetching, caching, errors and stale responses: the caller.
- Appended batches and their progress: `module:Table/useTableInfiniteScroll`.
- A placeholder for one cell whose value is still loading:
  `module:Table/useTableCellPlaceholder`.

## Public API and concepts

| Concept          | Closed values or states | Meaning                                                 | Default    | Owner                               | Stability |
| ---------------- | ----------------------- | ------------------------------------------------------- | ---------- | ----------------------------------- | --------- |
| Loading          | `true`, `false`         | The caller is loading the Table's data.                 | Controlled | Caller through this module          | Stable    |
| Placeholder rows | Integer 1 to 50         | Rows the Body shows while loading with no rows.         | 5          | `module:Table/useTableLoadingState` | Stable    |
| Busy             | Busy, idle              | The `<table>` carries `aria-busy="true"` while loading. | Idle       | `module:Table/useTableLoadingState` | Stable    |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Basis                                  | Draft review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------ |
| FR1 | A change of `isLoading` re-renders the Table's body section and its `<table>` element, not each product row.                                                                                                                                                                                                                                                                                                                                                                                                                                         | `component:Table` FR12                 | settled            |
| FR2 | While `isLoading` is true and the Table has no rows (`data` absent or empty), the Body shows `placeholderRowCount` placeholder rows in place of the empty-state row. The header is unchanged.                                                                                                                                                                                                                                                                                                                                                        | DEC-1                                  | settled            |
| FR3 | While `isLoading` is true and the Table has rows, the rows stay, with their keys, focus, selection and scroll position. Only the busy state (FR5) shows the load.                                                                                                                                                                                                                                                                                                                                                                                    | DEC-1                                  | settled            |
| FR4 | `placeholderRowCount` is an integer from 1 to 50. Any other value uses 5 and reports one development warning.                                                                                                                                                                                                                                                                                                                                                                                                                                        | DEC-2                                  | settled            |
| FR5 | While `isLoading` is true, the `<table>` carries `aria-busy="true"`; otherwise it carries no `aria-busy`. Placeholder rows carry `aria-hidden="true"`.                                                                                                                                                                                                                                                                                                                                                                                               | WAI-ARIA 1.2 `aria-busy`               | settled            |
| FR6 | The module announces the localized loading message once per busy start through the shared polite channel, and not on a rerender or a StrictMode replay. When an admitted incremental-loading source is already busy as a busy start begins (`component:Table` FR22), the module does not announce that start: the infinite-scroll command owns it. While `isLoading` stays true, that source starting or settling does not start another announcement. The end of loading is not announced; the rows or the empty state that follow are the outcome. | `spec:AST-086` FR2, FR6 and FR8        | settled            |
| FR7 | When `isLoading` turns false with empty `data`, the Table shows its empty state (`component:Table` FR8). With absent `data`, the Body has no row, as without the hook.                                                                                                                                                                                                                                                                                                                                                                               | `component:Table` FR8                  | settled            |
| FR8 | The module reads only its own `isLoading`. `useTableInfiniteScroll`'s loading does not show placeholder rows, and this module does not change that module's surface.                                                                                                                                                                                                                                                                                                                                                                                 | Ownership boundary                     | settled            |
| FR9 | Server rendering and the first client render show the same placeholder rows for the same props.                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `architecture:react-component-runtime` | settled            |

### Transformation and precedence order

- **ORD1 — Empty body.** Placeholder rows take the place of the empty-state row,
  including caller-supplied `emptyState` content, while FR2 applies.
- **ORD2 — Parent order.** `component:Table` FR26 and FR27 place placeholder rows and
  resolves a second loading-state declaration.

### Performance and resources

- **PR1 — Bounded rows.** At most 50 placeholder rows mount. A loading change
  renders the Body section, not each product row (FR1).

## Accessibility contract

- **AR1 — Hidden placeholders.** Placeholder rows and their placeholder cells are
  hidden from assistive technology (FR5); the table's header stays readable.
- **AR2 — One announcement.** The loading message is the only announcement this
  module makes (FR6), and Table adds no live region for it.

## Design relationships

| Anatomy or state | Design requirement                      | Representation authority | Module contract |
| ---------------- | --------------------------------------- | ------------------------ | --------------- |
| Placeholder rows | `component:Table` FR27 placeholder cell | Prescribed               | FR2, FR5        |

## Parent and system relationships

- `component:Table` owns aggregate module protocol, ordering, and composition,
  the placeholder row anatomy and the shared placeholder cell (FR26, FR27).
- `spec:AST-086` owns announcement delivery.

## Verification map

| Contract | Verification                                    | Representative states                                                                                                                 | Mutation or failure expectation                                                                           |
| -------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| FR1      | Row render count                                | `isLoading` toggled with rows                                                                                                         | A loading change that re-renders every row fails.                                                         |
| FR2-FR4  | Table tests of the Body                         | Absent and empty data, rows present, `placeholderRowCount` 1, 50, 0, 51 and 2.5, caller `emptyState`                                  | Placeholders that replace rows, ignore `placeholderRowCount` or leave the empty state while loading fail. |
| FR5-FR6  | Accessibility-tree test and an announcement spy | Busy start, rerender, StrictMode, busy end, an infinite-scroll load busy at the busy start, and one that starts and settles during it | A visible placeholder in the tree, a missing `aria-busy` or a repeated announcement fails.                |
| FR7-FR9  | Table tests, a server render and hydration      | Loading ends empty; both loading hooks on one Table                                                                                   | An empty state hidden after loading, or a server/client mismatch, fails.                                  |

## Decision log

### DEC-1 — Placeholder rows only where no rows exist

**Reference:** `module:Table/useTableLoadingState/DEC-1`
**Decider:** pending

Placeholder rows show only while the Table has no rows. A Table that reloads
keeps its rows, so a person keeps their place, focus and selection, and the busy
state tells assistive technology that the rows may change. Rejected: replacing
existing rows with placeholders while loading, which loses focus and selection.

### DEC-2 — Five placeholder rows by default

**Reference:** `module:Table/useTableLoadingState/DEC-2`
**Decider:** pending

Five rows show a table's shape at every density without filling a short card.
The cap of 50 bounds the rows that mount for a value the caller did not intend.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the parent
protocol, placeholder row anatomy or fallback order. It links to their owners.
