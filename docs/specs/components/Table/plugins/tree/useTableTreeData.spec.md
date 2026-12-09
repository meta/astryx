---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableTreeData
authority: current
archive_reason: null
superseded_by: null
approved_by: humbertovirtudes
approved_at: 2026-11-04
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/core/src/Table/plugins/tree/useTableTreeData.test.tsx,
    apps/storybook/stories/TableTree.stories.tsx,
    scripts/check-i18n-catalog.mjs,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [
    architecture:internationalization,
    architecture:public-component-api,
    architecture:react-component-runtime,
    spec:AST-009,
    module:Table/useTableRowExpansion,
    module:Table/TableAccessibility,
  ]
---

# useTableTreeData accessible-name, row-position and accessibility-default contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | Optional `getRowLabel?: (item: T) => string` supplies tree-row identity for expansion controls. `TableTreeRowMeta` takes optional `posInSet` and `setSize`. The returned plugin contributes `accessibility: {defaultModule, tree}`.                                      |
| Behavior                | A nonblank trimmed identity gives the localized expand/collapse button a named label; omitted or blank text uses the generic name. A data-mode tree table is a tree grid by default unless `module:Table/TableAccessibility` FR5 leaves the module inert (FR6).          |
| End-user impact         | Top-level and nested expansion controls identify their rows. Keyboard and screen-reader users get tree grid structure in each data-mode tree table that `module:Table/TableAccessibility` FR5 admits.                                                                    |
| Builder impact          | Callers opt in with row identity text; expansion state and verbs stay separate. `accessibility={null}` on Table keeps a native table.                                                                                                                                    |
| Compatibility/readiness | Additive optional API, plus one deliberate default change: a data-mode tree table that `module:Table/TableAccessibility` FR5 admits becomes a tree grid (FR6), an accessibility behavior fix under `spec:AST-017` FR53. Implementation release verification is separate. |
| Review checks           | Reject index/column-derived names, new visible content or stale names after a label/locale update.                                                                                                                                                                       |
| Governing rules         | Table owns aggregate composition; `module:Table/TableAccessibility` owns the tree grid pattern; internationalization and React runtime own their shared mechanisms.                                                                                                      |

This table is a review projection; the body below is authoritative.

## Intent

A tree expansion button identifies the row it controls at every depth, row meta carries each row's position in its complete sibling group, and the tree plugin gives its Table the tree grid accessibility module by default. This record contracts only accessible names, the naming callback, the row-position fields and the accessibility default, not the complete tree plugin or tree-view anatomy.

## Compatibility and migration

- Released default preserved: yes for naming; an omitted callback keeps generic localized expansion names. No for the accessibility pattern: a data-mode tree table that `module:Table/TableAccessibility` FR5 admits is a tree grid (FR6, `module:Table/TableAccessibility` DEC-2).
- Compatibility class: optional additive API with no tree-data, row-key or expansion-state change; one deliberate interaction default change (FR6).
- Migration decision: DEC-1 for naming; DEC-2 for the accessibility default. Consumer usage belongs in `useTableTreeData.doc.mjs`.
- Accessibility pattern: a data-mode tree table that `module:Table/TableAccessibility` FR5 admits follows that module's tree grid pattern (FR6). Any other tree table (`accessibility={null}`, a caller's grid module, an explicit Table `role`, children mode, or an inert tree grid module) keeps table semantics and the disclosure pattern: body rows carry no `aria-level` or `aria-expanded`, each parent row's expansion button carries `aria-expanded` (AR1) and, while expanded, `aria-controls` naming its child rows, and indentation stays visual. Both patterns meet WCAG 2.2 success criteria 1.3.1 (Info and Relationships) and 4.1.2 (Name, Role, Value).

## Ownership boundary

**Owns:** row-label input, whitespace normalization, named messages, consumption of the rendered expander's translation context, semantic label refresh and naming evidence; the optional `posInSet` and `setSize` fields of `TableTreeRowMeta` and the values `useTableTreeState` supplies for them; the plugin's `accessibility` contribution.

**Does not own:** internationalization-provider scope and update semantics, aggregate Table protocol, the tree grid role, row state, Tab stop and keys (`module:Table/TableAccessibility`), tree flattening, row keys, expansion state, hierarchy/selection semantics, control visibility, motion, row-click behavior or the complete hook configuration. No selection-label rule changes here.

## Public API and concepts

| Concept                    | Values                                      | Meaning                                          | Default                                   | Owner               | Stability                   |
| -------------------------- | ------------------------------------------- | ------------------------------------------------ | ----------------------------------------- | ------------------- | --------------------------- |
| Row identity text          | String returned for the row item            | Human-readable name excluding action verbs       | Callback absent                           | Caller              | Additive from first release |
| Effective label            | Trimmed nonempty string or absent           | Named or generic control label                   | Generic                                   | This module         | Stable                      |
| Name state                 | Collapsed or expanded                       | Localized expand/collapse wording                | Follows existing expansion state          | This module         | Stable                      |
| Row position               | 1-based `posInSet` and `setSize`, or absent | Position in the complete sibling group           | Absent; `useTableTreeState` supplies both | Caller / tree state | Additive from first release |
| Accessibility contribution | `{defaultModule, tree}`                     | The tree grid module and the tree facts it reads | Always contributed                        | This module         | Additive from first release |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                    | Evidence state                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------- |
| FR1 | `UseTableTreeDataConfig<T>` accepts optional `getRowLabel?: (item: T) => string`. It receives the existing item at any depth and never supplies row keys or expansion state. Text is not inferred from rendered columns.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Caller-owned identity; DEC-1             | Approved; implementation verified separately |
| FR2 | Trim surrounding whitespace. A nonempty result supplies `{label}` to `@astryx.tableTree.expandRowNamed` or `collapseRowNamed`, according to existing expansion state. Omitted or whitespace-only results select the existing `expandRow` or `collapseRow` message.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | DEC-1; internationalization ownership    | Approved; implementation verified separately |
| FR3 | Each rendered tree expander uses its own internationalization provider. Locale/override changes and changes to effective row-label text update the accessible name, including label-only changes without altering tree expansion state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Provider and semantic snapshot contracts | Verification required                        |
| FR4 | Naming does not change which rows have expanders, add visible text or alter native button role, `aria-expanded`, tree data, selection, keyboard interaction, focus or row-click behavior. Leaves without expansion controls do not gain them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Additive compatibility                   | Verification required                        |
| FR5 | `TableTreeRowMeta` accepts optional `posInSet?: number` and `setSize?: number`: the row's 1-based position in, and the size of, its sibling group. `useTableTreeState` supplies both from the siblings in the `data` it receives, after sibling sorting; a `getRowMeta` that returns both values supplies them instead. FR5 limit: `useTableTreeState` cannot count siblings that are not in its `data`, so for a paged or partly loaded sibling group without both values from `getRowMeta`, the values count the loaded siblings. This module renders neither; `module:Table/TableAccessibility` FR6 consumes them.                                                                                                                                                                                                                                     | Full-set position semantics              | Verification required                        |
| FR6 | The plugin that `useTableTreeData` returns contributes `accessibility: {defaultModule, tree}` (`module:Table/TableAccessibility` FR3): `defaultModule` is `tableAccessibilityTreeGrid`, and `tree` is the plugin's own `getRowMeta`, `onToggleItem` and `hasExpandableRows`, the same input it renders from. The module value is stable while the plugin's input is unchanged. The plugin statically imports the tree grid runtime, so every Table that uses the tree plugin ships it, whatever its mode; a Table without the tree plugin ships it only when its code imports `tableAccessibilityTreeGrid`; `architecture:component-import-boundaries` INV7 counts this import as one of the tree grid runtime's own (`module:Table/TableAccessibility` PR1). A Table `accessibility` prop overrides the default (`module:Table/TableAccessibility` FR2). | DEC-2                                    | Verification required                        |

### Transformation and precedence order

- **ORD1:** caller row text is normalized before message interpolation; existing expansion state chooses the verb and the rendered expander's provider supplies wording.
- **ORD2:** absent/blank identity selects generic wording. This expansion-specific fallback does not change the selection plugin's same-named callback behavior.

### Performance and resources

- **PR1:** a row-label update participates in the existing row's semantic notification. Naming introduces no independent tree store, observer, listener or asynchronous loader; unchanged semantic snapshots retain their identity.

## Accessibility contract

- **AR1:** expansion buttons expose the complete localized action/name and retain independent `aria-expanded` state at top-level and nested depths.
- **AR2:** computed accessibility-tree/browser names establish role/state/name exposure, not a specific spoken phrase. The tree navigation model of a tree grid is `module:Table/TableAccessibility`'s; this record promises none.

## Design relationships

| Anatomy                | Requirement                                                | Owner                                    | Contract |
| ---------------------- | ---------------------------------------------------------- | ---------------------------------------- | -------- |
| Existing tree expander | Names change without new visual content or control anatomy | Existing tree control; this naming slice | FR2-FR4  |

## Parent and system relationships

`component:Table` retains aggregate composition and renderer ownership. `architecture:internationalization` owns ICU messages, provider updates and catalog fallback. `architecture:react-component-runtime` owns external-store snapshot stability. The row-expansion naming module uses the same normalization boundary but owns a separate hook lifetime.

## Verification map

| Contract | Verification                                                           | States                                                                                                                                                                                                          | Failure expectation                                                                                                                                              |
| -------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1-FR2  | Tree plugin tests and browser accessible-name checks                   | Top-level/nested, collapsed/expanded, omitted/blank/named                                                                                                                                                       | Removing normalization/interpolation changes the expected names                                                                                                  |
| FR3      | Label-only and provider update tests                                   | Same tree data and expansion state; text/locale change                                                                                                                                                          | Omitting effective text from semantic refresh keeps a stale accessible name                                                                                      |
| FR4      | Existing tree state/performance/keyboard tests                         | Leaves, expansion toggles and named controls                                                                                                                                                                    | Naming must not introduce controls or change state/data/focus                                                                                                    |
| FR5      | `useTableTreeState` and type tests                                     | Roots, nested groups, sorted siblings; meta without the fields                                                                                                                                                  | A position counted before sibling sorting, or meta without the fields failing to typecheck, fails                                                                |
| FR6      | Tree plugin and Table resolution tests, plus the import-boundary check | Tree table `module:Table/TableAccessibility` FR5 admits (explicit unique `idKey`, expandable rows) with no prop; tree table without `idKey`; `accessibility={null}`; an explicit grid module; a flat Table page | No tree grid on an admitted tree table with no prop, a tree grid without `idKey`, a default that beats the prop, or tree grid code in a flat Table's graph fails |

## Decision log

### DEC-1 — Caller identity; localized component action

**Reference:** `module:Table/useTableTreeData/DEC-1`
**Decider:** humbertovirtudes, 2026-11-04.

The callback supplies identity only. Blank trimmed text uses generic expansion wording, matching the detail-row expander without imposing a new selection rule. Rejected: a full-action-label callback or inference from display-column content.

### DEC-2 — The tree plugin contributes the tree grid default

**Reference:** `module:Table/useTableTreeData/DEC-2`
**Decider:** `cixzhang`, `2026-12-03 17:44 PT` (chat)

> 17:44:05 "I was thinking we can make a public plugin, but it should also be composed with the useTableTreeData"
> 17:44:12 "So that should gain tree grid structure by default"
> 17:46:28 "and the tree data plugin can pass through tree grid"

The tree plugin already holds the tree facts the tree grid needs, so it passes
the tree grid module and those facts through to Table; the caller adds nothing.
Rejected: a separate treegrid plugin the caller composes, which most tree
tables would omit.

## Open questions

None.

## Content boundary

This record leaves the rest of the tree hook uncontracted here; consumer signatures/examples, implementation plans, audit results and parent/shared rules retain their own locations.
