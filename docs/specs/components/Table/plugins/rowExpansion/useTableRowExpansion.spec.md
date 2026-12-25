---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableRowExpansion
authority: current
archive_reason: null
superseded_by: null
approved_by: humbertovirtudes
approved_at: 2026-11-04
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/core/src/Table/plugins/rowExpansion/useTableRowExpansion.test.tsx,
    apps/storybook/stories/TableRowExpansion.stories.tsx,
    packages/core/src/Table/__tests__/TableRowExpandSlot.a11y.browser.spec.ts,
    scripts/check-i18n-catalog.mjs,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [
    architecture:internationalization,
    architecture:public-component-api,
    spec:AST-009,
    module:Table/useTableTreeData,
    spec:AST-017,
    spec:AST-094,
    component:TableCell,
  ]
---

# useTableRowExpansion accessible-name contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | Optional `getRowLabel?: (item: T) => string` supplies row identity, not action wording.                                                                                                                                                                                                                                          |
| Behavior                | A nonblank trimmed label gives a localized named expansion control; omitted or blank labels retain generic names. Under `hasRowClickExpansion`, cells carry no expansion action (FR4).                                                                                                                                           |
| End-user impact         | The accessible name identifies the row controlled by an expand/collapse button. In a Table whose rows expand on click, a person selects cell text, opens the browser's menu and long-presses cell content natively.                                                                                                              |
| Builder impact          | Callers opt in to row labels only when they have a human-readable row identity. Under `hasRowClickExpansion`, a caller that wants the cell expansion action back adds it through the cell's `contextMenuActions` (FR4).                                                                                                          |
| Compatibility/readiness | Additive optional naming API with generic labels by default. Under `hasRowClickExpansion`, cells lose the expansion action, a breaking interaction change released in a declared minor (FR4, DEC-2). Implementation release verification is separate. FR4 gap: the hook still adds the cell action under `hasRowClickExpansion`. |
| Review checks           | Reject hook-callsite locale capture, new visual content, selection semantics, or named context-menu copy.                                                                                                                                                                                                                        |
| Governing rules         | Table FR7 owns placement; internationalization owns catalogs and provider scope; this module owns the naming slice, the panel divider (FR5), the toggle's resting boxes (PR2; Table PR2) and the cell context-menu action it contributes.                                                                                        |

This table is a review projection; the body below is authoritative.

## Intent

The detail-row expansion control names the row it acts on without making callers own verbs, expansion-state wording or localization. This record contracts that accessible-name slice of the existing hook, the cell context-menu action the hook contributes, the divider an open or entering panel carries (FR5), and the toggle's resting boxes (PR2), a render constraint `component:Table` PR2 leaves to the module whose transform creates it.

## Compatibility and migration

- Released default preserved: yes; omitting the option keeps localized generic expand/collapse names.
- Compatibility class: the row label is an additive optional callback, and the panel-divider rule and resting toggle are the shipped hook's, with no row-key, motion or interaction change.
- Row-click Tables (FR4, DEC-2): with `hasRowClickExpansion`, cells no longer
  carry the Expand/Collapse row context-menu action. Compatibility class:
  breaking (`spec:AST-017` FR1, FR7), released in a declared minor as
  `[breaking]` (`spec:AST-017` FR31): a person who expanded a row from a
  cell's context menu now expands it by a click on the row or through the
  Expansion control. A Table that expands only through the Expansion control
  keeps the cell action. Migration: a caller that keeps a cell action under
  row-click expansion adds it through the cell's `contextMenuActions`
  (`component:TableCell` FR4).
- Migration decision: DEC-1 for row labels; DEC-2 for a row-click Table, whose callers add the cell action back through `contextMenuActions`. Consumer usage belongs in `useTableRowExpansion.doc.mjs`.

## Ownership boundary

**Owns:** the optional row-label callback, whitespace normalization, named-control messages, consumption of the rendered control's translation context, the divider an open or entering panel carries (FR5), the toggle's resting boxes (PR2), the cell context-menu action the hook contributes and when it contributes none (FR4), and their verification.

**Does not own:** internationalization-provider scope and update semantics, Table rendering/composition, expansion state, row keys, panel anatomy other than its divider, motion, interaction handlers, selection, or the complete hook configuration. Table and their existing owners retain those contracts. The selection plugin's callback behavior is not changed by this record.

## Public API and concepts

| Concept           | Values                            | Meaning                                         | Default                            | Owner       | Stability                   |
| ----------------- | --------------------------------- | ----------------------------------------------- | ---------------------------------- | ----------- | --------------------------- |
| Row identity text | String returned for the row item  | Human-readable identity, excluding action verbs | Callback absent                    | Caller      | Additive from first release |
| Effective label   | Trimmed nonempty string or absent | Named or generic control label                  | Generic                            | This module | Stable                      |
| Name state        | Collapsed or expanded             | Localized expand or collapse action             | Follows controlled expansion state | This module | Stable                      |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Basis                                                                                        | Evidence state                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| FR1 | `UseTableRowExpansionConfig<T>` accepts optional `getRowLabel?: (item: T) => string`. The hook supplies the existing row item; it does not infer text from columns or DOM or use that text as a row key.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Caller-owned identity; DEC-1                                                                 | Approved; implementation verified separately               |
| FR2 | Trim surrounding whitespace. A nonempty result supplies `{label}` to `@astryx.tableRowExpansion.expandRowNamed` or `collapseRowNamed`, according to expansion state. An absent callback or whitespace-only result uses the existing `expandRow` or `collapseRow` message.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-1; internationalization message ownership                                                | Approved; implementation verified separately               |
| FR3 | This module resolves names in the rendered control's translation context; `architecture:internationalization` owns that provider's scope and locale/override updates, including when it surrounds only Table inside the hook's caller.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Internationalization provider boundary                                                       | Verification required                                      |
| FR4 | Without `hasRowClickExpansion`, each cell of an expandable row contributes one Expand/Collapse row context-menu action, with generic localized expand/collapse wording. With `hasRowClickExpansion`, the hook contributes no cell context-menu action: a row click toggles the row, and the Expansion control stays the keyboard and assistive-technology path. A cell of that row then opens a context menu only for actions another plugin or the caller gives it (`component:TableCell` FR4); without them, a secondary click opens the browser's menu, a drag across cell text selects it without toggling the row, and a long press on cell text selects natively (`spec:AST-094` FR41). Row labels do not add visible text, alter layout or change control roles, `aria-expanded`, keyboard operation, focus or panel behavior. | Table FR7; DEC-2; `spec:AST-017` FR1, FR7 for the row-click removal; additive for row labels | Specified; implementation required for row-click expansion |
| FR5 | While a row's panel is open, the panel carries the divider below the row, and the row shows none. While the panel plays in, its one cell draws the stand-in divider across the panel's bottom edge, positioned against the panel's row, which does not move (`component:Table` FR14).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Table FR14                                                                                   | Verified by row-expansion glide and divider browser checks |

### Transformation and precedence order

- **ORD1:** caller identity text is normalized before message interpolation; controlled expansion state selects the action and the control's provider supplies its translation.
- **ORD2:** blank text falls back to the generic action, not an empty or whitespace-only accessible name. This boundary applies to expansion controls, not selection controls.

### Performance and resources

- **PR1:** naming adds no dataset scan, observation, asynchronous work or independent expansion state. Existing hook lifetimes remain owned by the hook.
- **PR2:** a collapsed expansion toggle, the button and every element inside it, has no positioned box, and no transform other than the RTL mirror, at rest, because WebKit pays for every positioned or transformed box in a table on each frame of a row glide (Table FR15).
- Known limit (non-normative): a toggle re-renders only the rows whose expanded state changed when the caller's row callbacks are stable; when they change on every render, a toggle still re-renders every row.

## Accessibility contract

- **AR1:** the native button has the complete localized action/row name; its expanded state remains exposed independently through `aria-expanded`.
- **AR2:** generic fallback remains available for callers without a usable label. Computed accessible-name/browser evidence does not promise a particular screen-reader phrase.

## Design relationships

| Anatomy           | Requirement                                               | Owner                        | Contract |
| ----------------- | --------------------------------------------------------- | ---------------------------- | -------- |
| Expansion control | Naming changes without new visual text or control anatomy | Table FR7; this naming slice | FR2-FR4  |

## Parent and system relationships

`component:Table` owns aggregate protocol and placement. `architecture:internationalization` owns ICU interpolation, provider updates and missing-message fallback. `module:Table/useTableTreeData` defines the same normalization boundary for tree expansion controls without combining the hook lifetimes.

## Verification map

| Contract | Verification                                                                                                                                                                     | States                                                                                                                                                                                                                                     | Failure expectation                                                                                                                                                                                                                                                                                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1-FR2  | Row-expansion tests and Storybook accessible-name probes                                                                                                                         | Omitted, blank, named, collapsed, expanded                                                                                                                                                                                                 | Removing interpolation or blank fallback produces wrong names                                                                                                                                                                                                                                                                                                                                                    |
| FR3      | Provider-placement/locale-update regressions                                                                                                                                     | Provider around only Table; locale changes                                                                                                                                                                                                 | Resolving in the caller's hook context fails the control-name assertions                                                                                                                                                                                                                                                                                                                                         |
| FR4      | Existing panel/menu/keyboard tests and matched browser checks; for row-click expansion, `useTableRowExpansion.test.tsx` and a real-browser check with mouse and real touch input | Named controls and context-menu action; with and without `hasRowClickExpansion`; a cell with another plugin's action; a secondary click, a drag across cell text and a long press on cell text; the Expansion control with Enter and Space | Named menu copy or altered state/focus fails compatibility checks; under row-click expansion, a cell that carries the expansion action, a secondary click on a cell without other actions that opens an Astryx menu, a drag across cell text that toggles the row or selects nothing, a long press on cell text that does not select natively, or an Expansion control that Enter or Space does not toggle fails |
| FR5      | TableRowGlide and TableStickyDividers browser specs; FR14 unit coverage                                                                                                          | Open and closed panels, pinned cells, theme and app borders                                                                                                                                                                                | A row divider above an open panel, or none below it, fails the divider checks                                                                                                                                                                                                                                                                                                                                    |
| PR2      | `TableRowExpandSlot.a11y.browser.spec.ts`                                                                                                                                        | Collapsed and open toggles, LTR and RTL                                                                                                                                                                                                    | A collapsed toggle with a positioned box, or a transform other than the RTL mirror, fails                                                                                                                                                                                                                                                                                                                        |

## Decision log

### DEC-1 — Row identity is caller text; action wording is component text

**Reference:** `module:Table/useTableRowExpansion/DEC-1`
**Decider:** humbertovirtudes, 2026-11-04.

The optional callback supplies identity only. Trimmed blank text uses the generic name, so opt-in never requires callers to duplicate verbs or localization. Rejected: a full-action-label callback or inference from a display column.

### DEC-2 — Under row-click expansion, cells carry no expansion action

**Reference:** `module:Table/useTableRowExpansion/DEC-2`
**Decider:** `cixzhang`, `<pending>`

A row click already toggles the row, so a cell expansion action adds nothing a
person needs. It takes over every cell instead: its context menu trigger blocks
text selection, a secondary click on a link opens the Astryx menu instead of the
browser's, and a long press opens the menu. The Expansion control stays the
keyboard and assistive-technology path, so no prop is added. Rejected: a
row-only mode in which the row is the control and the Expansion control is an
indicator, because `module:Table/TableAccessibility` writes a row's
`aria-expanded` only in tree grid mode and keeps both of its modes inert for a
Table with detail panels, so a row-only mode needs that module to change. Rejected: keeping the cell action, which leaves
every app that uses row-click expansion to remove it in its own cell plugin.

## Open questions

None.

## Content boundary

This record does not prescribe the complete expansion hook, tree anatomy, consumer examples, current audit results, implementation steps or shared system rules.
