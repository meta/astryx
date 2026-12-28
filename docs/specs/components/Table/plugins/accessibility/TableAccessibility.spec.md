---
schema_version: 3
template_version: 4
kind: module
id: module:Table/TableAccessibility
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-03
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility, interaction]
verified_by:
  [
    packages/core/src/Table/plugins/accessibility/tableAccessibilityGrid.listeners.test.tsx,
    packages/core/src/Table/plugins/accessibility/tableAccessibilityGrid.test.tsx,
    packages/core/src/Table/plugins/tree/useTableTreeData.test.tsx,
    packages/core/src/hooks/useTreeFocus.test.tsx,
    scripts/check-knowledge.mjs,
  ]
parent_component: component:Table
references:
  [
    spec:AST-020,
    spec:AST-017,
    spec:AST-009,
    spec:AST-058,
    architecture:interaction-modality,
    architecture:internationalization,
    architecture:public-component-api,
    architecture:component-import-boundaries,
    module:Table/useTableTreeData,
    module:Table/useTableActivation,
    module:Table/useTableRowsVirtualization,
    component:TreeList,
  ]
---

# TableAccessibility module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | Table takes `accessibility?: TableAccessibilityModule \| null`, one module. The exported constants `tableAccessibilityGrid` and `tableAccessibilityTreeGrid` are the two modules: plain `{mode, plugin}` objects that Table accepts by shape. A plugin may contribute a default module, tree facts or multiple selection through `TablePlugin.accessibility`, and reads the active mode from `TableRenderContext.accessibility`. `TableTreeRowMeta` takes optional `posInSet` and `setSize`. No module, `null`, or an inert module is the default mode: a native table. |
| Behavior                | Three modes. Default keeps native table semantics. Grid makes an admitted flat table one `grid` with a single row Tab stop and arrow keys between rows and into each row's cell controls. Tree grid makes an admitted tree table one `treegrid` with the same row stop plus level, expanded state, position and expand/collapse keys.                                                                                                                                                                                                                                   |
| End-user impact         | Keyboard and screen-reader users of each data-mode tree table that FR5 admits (FR3) get tree grid structure: they hear each row's level, expanded state and position, and move with arrow keys instead of tabbing through every chevron and checkbox. Flat tables keep the default mode unless their builder chooses grid.                                                                                                                                                                                                                                              |
| Builder impact          | Such tree tables change role to `treegrid` and their keyboard model with no new code; `accessibility={null}` keeps a native table. A flat table opts into grid with one prop. A tree table that FR5 admits exposes `treegrid` where it exposed `table`.                                                                                                                                                                                                                                                                                                                 |
| Compatibility/readiness | Additive for flat tables. A deliberate default change for data-mode tree tables that FR5 admits (DEC-2), an accessibility behavior fix under `spec:AST-017` FR53. Implementation, unit and real-browser verification are required before release.                                                                                                                                                                                                                                                                                                                       |
| Review checks           | Reject a second runtime beside the plugin pipeline, two modules active on one Table, a lazy or deferred load, a module runtime in the graph of a Table that imports neither module constant nor the tree plugin, a second Tab stop among body rows, or a module key model that differs from FR6–FR8.                                                                                                                                                                                                                                                                    |
| Governing rules         | `spec:AST-020` FR15 (required parts; the row stop and arrow keys as AR2's named extra); `architecture:public-component-api` INV19, INV21, INV22; `architecture:component-import-boundaries` INV7, INV10; `architecture:internationalization` INV11; `component:Table` FR9, FR10, FR17.                                                                                                                                                                                                                                                                                  |

This table is a review projection; the body below is authoritative.

## Intent

A Table's accessibility mode is one pluggable module. The default mode is the
native table every Table has. A module replaces it with a composite pattern:
grid for a flat table, tree grid for a tree table. The module owns the
pattern's role, roving row Tab stop, key model and focus preservation. Table
owns the slot: which module is in effect, and how the module's output joins
the one plugin pipeline. A data-mode tree table is a tree grid by default because the tree plugin
contributes the tree grid module; FR5 names the cases where the module stays
inert and the table stays native.

## Compatibility and migration

- Released default preserved: yes for flat tables and children-mode tables;
  no for data-mode tree tables that FR5 admits, which become tree grids (DEC-2).
  Row keys and identity status stay as released: Table checks `idKey` privately
  to admit a module (`component:Table` FR16).
- Compatibility class: additive Table prop, two additive module constants, one
  additive plugin field, one additive `TableRenderContext.accessibility` member
  and two optional `TableTreeRowMeta` fields; one deliberate default change for those tree tables.
- Release class: an accessibility behavior fix (`spec:AST-017` FR53): the change
  makes admitted tree tables conform to this record's current accessibility
  requirements (FR6–FR8, AR2), the APG Treegrid pattern with the extras AR2
  names. It needs no coexistence path and
  no app-layer code change: existing public props, types, exports, tokens and
  documented usage keep working unchanged, and the change adds only optional
  surface (the `accessibility` prop, the module constants, the plugin field, the
  `TableRenderContext.accessibility` member and the optional `TableTreeRowMeta`
  fields `posInSet` and `setSize`). Its
  Changeset names the old and new behavior and the APG Treegrid pattern it
  serves.
- A data-mode tree table that FR5 admits (FR3) changes what FR6 to FR10 and AR3 define: the `<table>` role is `treegrid`; rows expose `aria-level`,
  `aria-expanded`, `aria-posinset` and `aria-setsize`; the body rows hold one
  Tab stop in place of each Expansion control's and cell control's stop; Up,
  Down, Home, End and the Page keys move between rows, the inline arrows expand,
  collapse and reach cell controls, and Enter or Space toggles a row; a pointer
  press on a row's plain area moves focus to that row, and focus moves to the
  nearest remaining row when its row collapses or leaves (FR9); a focused row
  shows a focus ring; and with multiple selection composed the table carries
  `aria-multiselectable`; with either selection plugin each unselected row `getIsItemSelectable` admits, disabled ones included,
  carries `aria-selected="false"` (FR10). Header controls keep their Tab stops.
  `accessibility={null}` restores the native table and the disclosure pattern
  of `module:Table/useTableTreeData`.
- Migration decision: DEC-2.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `accessibility` slot's closed modes, the module object, the two
  constants, the plugin default contribution, and the precedence that picks
  one module (FR1–FR4).
- While a module is active: the `grid` or `treegrid` role on the Table element
  and `aria-multiselectable` while multiple selection is composed (FR10); the
  computed `row`, `gridcell`, `rowheader` and `columnheader` exposure
  inside it; tree grid row `aria-level`, `aria-expanded`, `aria-posinset` and
  `aria-setsize`; the roving Tab stop across body rows; the tab order of
  controls inside body cells; the row and cell-control key model; the row
  focus ring; and focus preservation across expansion and data changes.

**Does not own / non-goals**

- Plugin protocol, ordering, row-model and windowing admission, the Scroll
  region's own Tab stop (`component:Table` FR1) and the focus owner for
  removed loading and windowed rows (`component:Table` FR22) — owned by
  `component:Table`.
- Tree flattening, row keys, expansion state, indentation, the Expansion
  control and its name — owned by `module:Table/useTableTreeData`.
- Row actions and their Enter and Space keys — `module:Table/useTableActivation`.
  Selection state, `aria-selected` and selection controls — the selection
  plugin (`component:Table` FR6, `component:TableRow` FR5).
- Accessibility that every mode keeps: column header `scope`, `aria-sort`
  and the multi-sort priority description, the selection toolbar's count
  announcement, `aria-rowindex` and `aria-rowcount`, and caller-marked row
  headers. They stay with their current owners and are not modules.
- Focus moving cell by cell, a focusable cell without a control, an editing
  mode inside cells, keyboard range selection, and typeahead.
- Accessibility modules for components other than Table (OQ3).

## Public API and concepts

| Concept             | Closed values or states                                                                                                                | Meaning                                                                                                           | Default                                    | Owner                             | Stability                   |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------- | --------------------------- |
| Mode                | `default`, `grid`, `treeGrid`                                                                                                          | The accessibility pattern the Table element exposes                                                               | `default`                                  | `module:Table/TableAccessibility` | Additive from first release |
| `accessibility`     | `TableAccessibilityModule`, `null`, absent                                                                                             | The caller's module; `null` chooses the default mode                                                              | Absent: the plugin default, else `default` | Caller                            | Additive from first release |
| Module              | `TableAccessibilityModule`: a plain object with a readonly `mode` of `grid` or `treeGrid` and a readonly `plugin`, that mode's runtime | One mode's runtime; Table accepts any object of this shape                                                        | —                                          | `module:Table/TableAccessibility` | Additive from first release |
| Module constant     | `tableAccessibilityGrid`, `tableAccessibilityTreeGrid`                                                                                 | Frozen exported module values; no call and no options                                                             | —                                          | `module:Table/TableAccessibility` | Additive from first release |
| Plugin contribution | `TablePlugin.accessibility?: {defaultModule?, tree?, multiselectable?}`                                                                | A plugin's default module, the tree facts a tree grid module reads, and whether its rows allow multiple selection | Absent                                     | Contributing plugin               | Additive from first release |
| Activity            | `active`, `inert`                                                                                                                      | Whether the module in effect contributes anything to the render                                                   | Derived (FR5)                              | `module:Table/TableAccessibility` | Stable                      |
| Row stop            | One body row key                                                                                                                       | The row that holds `tabindex=0`                                                                                   | First body row                             | `module:Table/TableAccessibility` | Stable                      |
| Cell control kind   | `press`, `editable`                                                                                                                    | Whether arrow keys belong to the module or to the control (FR8)                                                   | Derived from the element's role and type   | `module:Table/TableAccessibility` | Stable                      |

`tree` is a `TableTreeAccessibilitySource`: the structural input the tree
plugin already holds:
`getRowMeta` (level, expandability, expanded state, and optional `posInSet`
and `setSize`), `onToggleItem` and `hasExpandableRows`. It is not a second
tree store. Consumer signatures and examples belong in the Table and module
docs.

## Behavioral contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Basis                                                                                            | Evidence state        |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------- |
| FR1  | A Table has exactly one mode at a time. A module is a plain object `{mode, plugin}`: `mode` is `grid` or `treeGrid`, and `plugin` is that mode's runtime, a hook that Table calls at FR4's point and that returns one `TablePlugin`. The exported constants `tableAccessibilityGrid` and `tableAccessibilityTreeGrid` are frozen modules of the two modes; they take no call and no options, need no DOM work and hold no state. Table accepts any object of this shape, so an object written by hand, or one from a copy of this code, works like a constant. A module whose `plugin` is a function created during render has a new `plugin` on each render, so Table remounts on each render (FR4). An object whose `mode` is neither value or whose `plugin` is not a function is not a module: Table treats it as absent and emits one development diagnostic. One module value can serve any number of Tables, because each Table keeps its own focus state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | DEC-1, DEC-3, DEC-4; `architecture:public-component-api` INV19                                   | Verification required |
| FR2  | Table resolves the module in effect once per render, before it builds sections: (1) an `accessibility` prop that is a module wins; (2) `accessibility={null}` chooses the default mode and ignores every plugin default; (3) otherwise the `defaultModule` of the first plugin in the resolved plugin order (`component:Table` FR9) that contributes one; (4) otherwise the default mode. When two plugins contribute modules of different modes and the caller passes no `accessibility`, Table emits one development warning naming both plugins and keeps rule 3's winner. Two contributions of the same mode emit no warning. OQ2 decides between this winner and the default mode for disagreeing contributions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | DEC-1; OQ2                                                                                       | Verification required |
| FR3  | `useTableTreeData` contributes `accessibility: {defaultModule, tree}`: a tree grid module and its own tree facts. A data-mode tree table that FR5 admits is one whose module in effect (FR2) is that tree grid module, or a caller's tree grid module, and that FR5 keeps active: data mode, the `tree` row model (no detail panels or grouped rows composed), `hasExpandableRows` true, valid unique canonical identity from an explicit `idKey`, and no explicit Table `role`. Each such table is a tree grid without other code, and a caller's explicit tree grid module reads the same facts. Every other tree table, children mode included, stays native. A tree grid module in effect with no `tree` contribution is inert, with FR5's data-mode diagnostic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | DEC-2                                                                                            | Verification required |
| FR4  | The module in effect joins the one plugin pipeline. Table calls the module's runtime at one fixed point of its render, after it resolves the named plugins, and the runtime returns one `TablePlugin`. Table appends that plugin after every named plugin, so its row transforms see the accumulated row props and earlier handlers run first (`component:Table` FR10). The plugin of either module declares `rowModel: 'flat'`, which `component:Table` FR17 never counts as a non-flat model, so the admitted row model with a module is the one without it: a module never turns a flat Table into `tree`, or a grouped or detail Table into `custom`. No module renders rows, wraps the renderer, or keeps a second row model, key store, viewport or scroll subscription. A new module value with the same mode and the same `plugin` keeps the row stop and focus. A change of the module in effect (FR2) to another mode or another `plugin`, or to or from no module, is a remount boundary for the Table, because Table calls the module's `plugin` as a hook, as turning row windowing on or off is (`component:Table`, Compatibility and migration). A module that turns active or inert under FR5, for example when rows load or identity becomes invalid, updates in place: the Table stays mounted and the module takes or restores `tabIndex` values (FR7, ORD2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | DEC-1; `component:Table` FR10, DEC-5                                                             | Verification required |
| FR5  | A grid module is active only when Table renders in data mode, the admitted row model is `flat`, every row has valid unique canonical identity from an explicit `idKey` (`component:Table` FR16), Table admits no row windowing, and the caller passes no explicit Table `role`. A tree grid module is active only in data mode with the admitted row model `tree`, a `tree` contribution whose `hasExpandableRows` is true, valid unique canonical identity for every row from an explicit `idKey`, which Table checks privately without changing any row's released key or status (`component:Table` FR16), and no explicit Table `role`. Both modes need that identity because FR7 and FR9 keep the row stop and focus on a row by its canonical key; without `idKey` Table keys rows by position, so a sort or an insertion would move focus to another record. Otherwise the module is inert: every transform passes its input through and the table renders in the default mode. An inert module the caller passes in `accessibility` emits, in data mode, one development diagnostic naming the unmet condition; an inert plugin default, such as the tree plugin's on flat data, data whose rows have not loaded, a table without `idKey`, a `custom` row model or an explicit `role`, is silent. Tree rows composed with expanded detail panels or grouped rows admit as the `custom` row model in either plugin order (`component:Table` FR17), so a tree grid module is inert there.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `component:Table` FR16, FR17, FR18                                                               | Verification required |
| FR6  | While active, the Table element has `role="grid"` or `role="treegrid"` and keeps its accessible name (`component:Table` FR1). Header rows compute to `row` with `columnheader` cells; body rows compute to `row` with `gridcell` cells, and a cell the caller marks as a row header computes to `rowheader`. The module adds no row `aria-label`: a row's name comes from its cells. In tree grid mode every body row has `aria-level` (row meta level plus one), every row with children has `aria-expanded`, and every row has `aria-posinset` and `aria-setsize` for its sibling group: from row meta when it supplies both, otherwise from the rows sharing its parent among the rows Table receives. Values never come from mounted rows. FR6 limit: Table cannot count siblings it does not receive, so a paged or partly loaded sibling group without both values in row meta counts its received rows (`module:Table/useTableTreeData` FR5). Values update in the same commit as an expansion, sort or data change. In grid mode the module writes no `aria-level`, `aria-expanded`, `aria-posinset` or `aria-setsize`. In both modes it writes no `aria-rowcount`, `aria-rowindex`, `aria-colcount` or `aria-colindex`; Table writes them as in the default mode (`component:Table` FR20, FR23). An active module without an accessible name emits one development diagnostic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | APG Grid and Treegrid roles and states; `spec:AST-020` FR15; `module:Table/useTableTreeData` FR5 | Verification required |
| FR7  | Exactly one body product row has `tabindex="0"` and every other body product row `-1`; the empty-state row and synthetic rows never take it, and with no body product rows no row holds the stop. The empty-state row is outside the module: its controls keep their Tab stops, so a table with no rows still reaches an empty-state action. The stop starts on the first body product row and follows whichever row, or control inside a row, receives focus by key, pointer or script. Focusable elements inside the cells of body product rows, the Expansion control included, have `tabindex="-1"` while active and get back the caller's value when the module becomes inert or unmounts. Header controls and the Scroll region keep their own Tab stops. Tab from a row leaves the table, and Shift+Tab from a row moves to the previous Tab stop before the body rows: a header control, the Scroll region or the element before the table. With focus on a body row in either mode: Down and Up move to the next and previous body row, stopping at the ends; Home, End, Control+Home and Control+End move to the first and last body rows; PageUp and PageDown move by the rows that fit in the rows' visible block size, at least one, stopping at the first and last body rows; the visible block size is the part of the viewport that the Scroll region and every scrolling ancestor leave visible, so a page-scrolled table moves by the rows on screen. With `module:Table/useTableStickySections`, a header or footer section the plugin makes sticky is not part of that visible block size. In grid mode the inline-end arrow moves into the row's first cell control and does nothing when the row has none, the inline-start arrow does nothing, and Enter and Space are left to the row's other handlers, such as activation, which run before the module (ORD2). In tree grid mode the inline-end arrow expands a collapsed row, else moves into the row's first cell control other than the Expansion control, and does nothing when the row has none; the inline-start arrow collapses an expanded row, else moves to the parent row, and does nothing on a collapsed root row or a root leaf; Enter and Space toggle a row with children, do nothing on a leaf, and never scroll. | APG Grid and Treegrid keyboard; `spec:AST-020` FR15; DEC-2                                       | Verification required |
| FR8  | A row's control sequence is its focusable cell controls in DOM order; in tree grid mode it leaves out the Expansion control, which no arrow, Home, End or Tab reaches. An Expansion control that holds focus, after a pointer press, takes the keys of its row (FR7). With focus on a press cell control (button, link, checkbox, radio, menu trigger): the inline-end and inline-start arrows move to the next and previous control in the row, the inline-start arrow on the first control moves to the row, the inline-end arrow on the last control does nothing, Home and End move to the row's first and last controls, Control+Home and Control+End move to the first and last body rows, Up and Down move to the previous and next body row, and Escape moves to the row; Enter, Space, PageUp and PageDown belong to the control. In a row with no editable cell control, Tab from a cell control leaves the table and Shift+Tab moves to its row. With focus on an editable cell control (text entry, contenteditable, select, slider, spinbutton, combobox), every arrow, Home, End, Page and printable key, with or without Control, belongs to the control; Escape the control does not consume moves to the row. In a row that holds an editable cell control, Tab and Shift+Tab on any of the row's cell controls move between the row's controls; Tab from its last control leaves the table, and Shift+Tab from its first moves to the row. The module handles a key only when no earlier handler prevented its default, its target is the focused row or a control in that row's cells, and it is unmodified or modified only by Control for Home and End or by Shift for Tab in a row that holds an editable control. It prevents the default of every key it handles. Portalled content, Alt and Meta chords, other Shift chords and printable characters pass through; the module has no typeahead.                                                                                                                                                                                                                                                                                                                                                                                    | APG Grid cell keys; `spec:AST-058` FR5                                                           | Verification required |
| FR9  | The inline-end and inline-start arrows resolve from the computed direction of the Table element at the key press (`architecture:internationalization` INV11). A focused row keeps focus across sort, filter and data changes while its canonical key stays in the rows. When the focused or stop row leaves, or a tree grid row collapses over it, focus and the stop move to its nearest remaining ancestor, else the row now at its position, else the previous row; with no body rows left, focus moves to the named Scroll region as `component:Table` FR22 does. Focus moves only if it was inside the removed rows. Moving focus to a row scrolls it into view through native focus. A pointer press on a row's non-interactive area moves focus and the stop to that row with no focus ring (`architecture:interaction-modality` INV1, INV4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `component:Table` FR16, FR22; `component:TreeList` AR2                                           | Verification required |
| FR10 | Selection checkboxes are press cell controls, and Space on a row never toggles selection. `useTableSelection` contributes `accessibility: {multiselectable: true}` (`component:Table` FR32); while a module is active and that contribution is present, the module writes `aria-multiselectable="true"` on the Table element, and the selection plugin, reading the active mode from `TableRenderContext.accessibility` (`component:Table` FR32), writes `aria-selected="false"` on each unselected row that `getIsItemSelectable` admits, rows `getIsItemEnabled` disables included. Rows `getIsItemSelectable` excludes carry no `aria-selected`, so they do not read as selectable. The module writes no `aria-selected`. `useTableSingleSelection` contributes no `multiselectable`, so an active module writes no `aria-multiselectable` for it, and its rows follow the same `aria-selected` rule. While a module is active its radios are press cell controls: the row stop (FR7) replaces the radio group's own Tab stop, the module's Up, Down and inline arrows move focus without choosing a radio, and Space on the focused radio chooses it. Composed with `module:Table/useTableActivation`, Enter and Space on a focused grid row request activation as activation defines, and activation keeps the module's row `tabindex` values (`module:Table/useTableActivation` FR7). A grid module declares no whole-row owner; a tree grid module declares `wholeRowOwner: 'navigation'` (`component:Table` FR17) only while a `tree` contribution is present, and none otherwise.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `component:Table` FR17; `component:TableRow` FR5                                                 | Verification required |

FR7 gap: a keyboard user can meet an extra Tab stop inside the grid before Tab leaves the table, one for each focusable element inside a shadow root that a cell attaches after its row mounts, or inside a closed shadow root, and for each cell box that scrolls its own content without a `tabindex` of its own.

### Transformation and precedence order

- **ORD1 — Resolution.** Table resolves the named plugins (`component:Table`
  FR9), then the
  module in effect (FR2), then admission (`component:Table` ORD5), then the
  module's activity (FR5), before it builds any section.
- **ORD2 — One pipeline.** The module's plugin runs after every named plugin in
  each transform phase. Earlier handlers run first and their
  `preventDefault` skips the module (FR8). An earlier row `tabIndex`,
  activation's included, is replaced while active and restored when inert.
- **ORD3 — Key resolution.** Classify the target (row, press control, editable
  control, outside), resolve direction from the DOM (FR9), then apply FR7 or
  FR8. An editable control's own key handling precedes the module.

### Performance and resources

- **PR1 — Bytes follow imports.** Each module constant statically imports its own
  mode's runtime, and `useTableTreeData` statically imports the tree grid
  runtime. A Table ships a module runtime only when its code imports a module constant or the tree
  plugin; a Table that imports neither ships only the slot's resolution code in
  Table, at most 0.3 KB minified and gzipped
  (`architecture:component-import-boundaries` INV10). A tree-plugin Table in the
  default mode still ships the tree grid runtime, because the import, not the
  mode, decides the bytes. No module code is loaded
  lazily, deferred or fetched on first use; module boundaries and static
  imports alone decide who pays. The tree grid runtime is part of the tree
  capability (DEC-2), so `architecture:component-import-boundaries` INV7 counts
  both `tableAccessibilityTreeGrid` and `useTableTreeData` as its own
  public imports; Table imports neither and reaches the runtime only through the
  module value a caller or plugin passes.
- **PR2 — Budgets.** The grid runtime's own code stays within 4 KB and the
  tree grid runtime's within 2 KB, minified and gzipped, each excluding the
  shared focus hooks it reuses (PR4).
- **PR3 — Focus moves are local.** An inert module adds no attributes,
  handlers, listeners or observers. A focus or stop move re-renders at most the
  two rows whose `tabindex` changes. A key press reads only the body row
  sequence and the focused row's controls; the Page keys also read the visible
  block size and the block sizes of the rows the move passes. Cell-control `tabindex` management runs when a row's cells mount
  or change, and adds no document-level listener.
- **PR4 — Shared focus engines.** The tree grid runtime drives rows with the
  shared tree focus hook, `useTreeFocus`, which TreeList also uses. Both
  runtimes resolve direction with `isRtlElement`, find cell controls with the
  shared `focusableSelector`, and follow keyboard modality with the shared
  interaction-modality tracker. Neither runtime adds a second key engine for
  the tree pattern. `useGridFocus` and `useListFocus` move focus between cells
  and items of equal rank, not between rows and their controls, so grid mode
  does not use them.

## Accessibility contract

- **AR1 — The default mode keeps the native baseline.** With no module, a Table keeps native table semantics, header `scope`,
  `aria-sort`, the sort priority description, the selection toolbar's
  announcement, `aria-rowindex` and `aria-rowcount`, and the Scroll region stop.
  An active module removes none of them except the `table` role, which FR6
  replaces with `grid` or `treegrid`.
- **AR2 — Pattern adoption.** Grid mode adopts the APG Grid pattern and tree
  grid mode the APG Treegrid pattern (`spec:AST-020` FR15), each as one
  composite control with row focus. Named exceptions, each with its reason:
  - Rows take focus in place of cells, and cells without a control never take
    focus: a Table row is one record, so moving by row reads each record once
    and keeps one stop per record, as TreeList rows do; plain cells hold only
    text that the row's name already carries.
  - The header row is outside the roving set: its controls (sort, select all,
    expand all) are commands over the whole column or table, not records, so
    they keep their own Tab stops and stay reachable without entering the rows.
  - The Scroll region keeps its own stop while it overflows: the rows move
    focus by record and never scroll the region sideways, and `component:Table`
    FR1 needs a keyboard path to that scroll.

  Extras adopted beyond `spec:AST-020` FR15's rule, named as FR15 requires: the
  one row Tab stop and the FR7 and FR8 key model (arrow keys, Home, End and the
  Page keys), in both modes. In the default mode a tree table is a set of independently focusable chevrons
  and cell controls, and a flat table's cell controls are separate stops too, so FR15 alone gives them no arrow keys. The module adopts
  them because a keyboard user moves through a table by record: one stop per
  table and arrows between rows replace a Tab press per control in every row,
  and the tree grid's level, expanded state and position are announced on the
  row that the arrows reach (DEC-1, DEC-2).

  Adopted beyond those exceptions: with multiple selection composed, the module
  writes `aria-multiselectable` (FR10); the selection plugin in use writes
  `aria-selected` on its selectable rows, `"false"` while a module is active
  (`component:TableRow` FR5, `component:Table` FR32).

  WCAG 2.2 outcomes these mechanics support: 1.3.1 Info and Relationships (role,
  level, expanded state, position, selection), 2.1.1 Keyboard and 2.4.3 Focus
  Order (one row stop and the FR7 and FR8 keys), 4.1.2 Name, Role, Value (FR6),
  and, through AR3, 2.4.7 Focus Visible and 2.4.11 Focus Not Obscured (Minimum).

- **AR3 — Visible focus.** A focused row paints an inset ring in the shared
  focus ring colour and width, fully visible over pinned cells and at the
  first and last rows, after keyboard input only
  (`architecture:interaction-modality` INV1, INV3); under forced colours the
  row draws it as its outline. The row's cells draw the ring, so a pinned cell
  keeps its part of it. A cell control paints its own ring.
- **AR4 — Exposure, not phrasing.** Computed role, name, level, expanded state,
  position and focus establish the contract. No live region is added and no
  spoken phrase is promised; real assistive-technology evidence follows
  `spec:AST-009` only for a recorded divergence.

## Design relationships

| Anatomy or state  | Design requirement                                             | Representation authority | Module contract |
| ----------------- | -------------------------------------------------------------- | ------------------------ | --------------- |
| Focused row       | Shared focus ring, inset, on the whole row                     | Prescribed: shared ring  | AR3             |
| Expansion control | Unchanged anatomy; leaves the keyboard order in tree grid mode | Existing tree control    | FR7             |

## Parent and system relationships

- `component:Table` owns the `accessibility` prop's place in its props, the
  plugin protocol and ordering (`component:Table` FR9), admission (its FR17,
  FR18), the Scroll region (its FR1), the removed content focus owner (its
  FR22) and the slot's place in the pipeline (its FR32).
- `module:Table/useTableTreeData` contributes the tree grid default and its
  tree facts (its FR6); outside tree grid mode it keeps the disclosure pattern.
- `spec:AST-020` FR15 governs pattern adoption; `component:TreeList` AR2 is
  the collapse-focus precedent; `spec:AST-058` FR5 is the in-row control
  precedent.
- `architecture:public-component-api` INV19 is the plug-in precedent: a costly
  behavior plugs in through a value on one prop.
- `module:Table/useTableGrid` is archived and superseded by this record. Grid
  mode (FR5–FR9) holds its flat-table requirements with two differences: with
  selection composed, FR10 writes `aria-multiselectable` and
  `aria-selected="false"`, because the selection plugin reads the active mode
  from `TableRenderContext.accessibility`; and the module's plugin runs after
  every named plugin (ORD2), so activation's row handlers run before it, and
  Enter and Space on a grid row reach activation (FR7). Table has no separate
  grid plugin hook.

## Verification map

| Contract      | Verification                                                                                  | Representative states                                                                                                                                                                                                                                                                                                                                                                       | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1, FR4      | Module-value unit tests and a Table render-count test                                         | One constant shared by two Tables; a hand-written `{mode, plugin}` object; a malformed object; mode change; a same-mode swap to a module with another `plugin`                                                                                                                                                                                                                              | State shared between Tables, a hand-written object of the shape refused, a malformed object treated as a module or without a diagnostic, a lost stop on a same-mode value with the same `plugin`, a same-mode swap to another `plugin` without a remount, or a second renderer fails                                                                                                                                                                                                                                                                                                                         |
| FR2, FR3      | Table resolution unit tests                                                                   | Prop module; `null`; tree plugin default; two custom plugins with different defaults in both record orders                                                                                                                                                                                                                                                                                  | A plugin default beating the prop, `null` not restoring native, or a missing or repeated warning fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| FR5           | Module unit tests                                                                             | Flat with and without `idKey`; windowed; tree with and without `idKey`; tree-only table with an `idKey` and duplicate keys; tree with detail rows; tree before its rows load; caller `role`; children mode; caller module and plugin default                                                                                                                                                | A tree-only table with an `idKey` and duplicates whose module is active, or whose `TableRowContext` key or `identityStatus` changes from its released value, any attribute or handler while inert, a missing diagnostic for an inert caller module in data mode, or a diagnostic for an inert plugin default, fails                                                                                                                                                                                                                                                                                          |
| FR6, AR2, AR4 | Unit DOM assertions plus a real-Chromium accessibility-tree check                             | Grid and tree grid; roots, nested rows, leaves; expand, collapse, sort; supplied and derived positions                                                                                                                                                                                                                                                                                      | A `table` role while active, a row `aria-label`, a leaf with `aria-expanded`, or a position from mounted rows, or a derived position that overrides supplied row meta, fails                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR7–FR9       | Unit key tests for every key and a real-browser keyboard walk in Chromium, Firefox and WebKit | Both modes; first and last rows and controls; rows with no control; editable control and Tab or Shift+Tab on a press control beside it; Shift+Tab from a press control and from a row; Page keys on rows and controls; leaf and root rows; empty state with an action; RTL; collapse over focus; row removal; PageUp and PageDown with the sticky-sections plugin's header and footer stuck | A missing move, a wrap, a handled modified key outside FR8's list, a Space that scrolls, a Page move by other than the rows on screen in a page-scrolled table or past the first or last body row, typeahead, a focused row left out of view, an unreachable empty-state action, focus on `body`, or unmirrored arrows fails; a page step that lands the focused row under a stuck section                                                                                                                                                                                                                   |
| FR10          | Composition unit tests                                                                        | Selection with and without a module; selection under `accessibility={null}`; a tree grid module turning inert in place; activation; a grid Table composed with selection and infinite scroll; single selection under each mode; a flat Table with activation and infinite scroll under a caller's tree grid module; grouped and detail Tables under a caller's module; grouped rows         | Space toggling selection, a module-written `aria-selected`, an unselected row `getIsItemSelectable` admits, disabled or not, without `aria-selected="false"`, or a row `getIsItemSelectable` excludes with any `aria-selected`, while a module is active with selection composed, a missing `aria-multiselectable="true"` with selection composed, a grid or tree grid module that changes the admitted row model or stops infinite scroll loading, an `aria-selected="false"` in the default mode, under `accessibility={null}` or left after a module turns inert, or activation losing the row stop fails |
| AR1, AR3      | Base Table accessibility contract with no module, plus focus-ring screenshots                 | Default mode; pinned first column; light and dark; forced colours                                                                                                                                                                                                                                                                                                                           | A baseline attribute missing in default mode, or a clipped or pointer-shown ring, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| PR1–PR4       | Import-boundary check and bundle-size check                                                   | Table that imports no module constant and no tree plugin; grid; tree table; tree table with `accessibility={null}`; page with TreeList and a tree table                                                                                                                                                                                                                                     | A module runtime in the graph of a Table that imports neither module constant nor the tree plugin, a dynamic import, or a budget overrun fails                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Decision log

### DEC-1 — One accessibility slot, three modes, through the plugin pipeline

**Reference:** `module:Table/TableAccessibility/DEC-1`
**Decider:** `cixzhang`, `2026-12-03 17:44 PT` (chat)

> 17:44:37 "Hmm okay I think we should have a way to plugin accessibility modules"
> 17:44:50 "Specifically, the options would be tree grid, grid, and default just normal table"
> 17:45:15 "And we should enable that consistently, like useTableAccessibilityTreeGrid, useTableAccessibilityGrid, etc."
> 17:45:32 "Then make a parallel API like accessibility={useTableACcessibilityGrid}"
> 17:45:52 "AAlso maybe it doesn't need to be a hook? We could also make a create and that improves flexibility"
> 17:46:18 "Then I guess plugin system needs a way to pass through an accessibility prop to the main table"
> 17:46:36 "Okay please spec this out properly"

A Table's accessibility pattern is one module in one prop, separate from the
general plugin record, because exactly one pattern can describe the Table
element. The module's output runs in the existing plugin pipeline, so there is
one renderer and one transform order. Plugins pass a default module through to
Table; the caller's prop wins.

### DEC-2 — Tree tables are tree grids by default

**Reference:** `module:Table/TableAccessibility/DEC-2`
**Decider:** `cixzhang`, `2026-12-03 17:44 PT` (chat)

> 17:44:05 "I was thinking we can make a public plugin, but it should also be composed with the useTableTreeData"
> 17:44:12 "So that should gain tree grid structure by default"
> 17:46:28 "and the tree data plugin can pass through tree grid"

A tree table admitted by FR5 is a tree grid by default: its rows announce level,
expanded state and position, and one row stop with arrow keys replaces a stop
per chevron and control, the extras AR2 names beyond `spec:AST-020` FR15.
Non-tree tables keep their accessibility mode.
Rejected: tree grid as an opt-in plugin, which leaves most tree tables without
level, expanded state and position.

### DEC-3 — One name family

**Reference:** `module:Table/TableAccessibility/DEC-3`
**Decider:** `cixzhang`, `2026-12-03 17:43 PT` (chat)

> 17:43:25 "useTableTreegrid -> useTableTreeGrid"

Every module name ends in `TableAccessibility<Mode>`, with `TreeGrid` cased as
two words. The module values are the constants `tableAccessibilityGrid` and
`tableAccessibilityTreeGrid` (DEC-4).

### DEC-4 — Modules are plain values matched by shape

**Reference:** `module:Table/TableAccessibility/DEC-4`
**Decider:** `cixzhang`, `2026-12-04 13:17 PT` (decision card, option B)

> 13:17 "is a factory necessary vs a config?What inputs might it have?"

A module takes no inputs: everything a mode needs comes from the Table and the
tree plugin's contribution, and each Table keeps its own focus state (FR1). A
factory or a hook would add a call that carries nothing, so each mode is an
exported constant, a plain `{mode, plugin}` object. Table accepts any object of
that shape, so a copy of this code and the package read each other's modules
with no shared key. The
value carries its own runtime, so the import still decides the bytes (PR1).

Rejected: factories, hooks, a string mode and an opaque module (no input needs a call, a string ships both runtimes, a copy cannot read an opaque module).

## Open questions

- **OQ2 — Two plugins contributing different modules.** FR2 keeps the first
  contribution in the resolved plugin order and warns. The alternative is to
  fall back to the default mode and warn, as conflicting whole-row owners
  neutralize activation (`component:Table` FR17).
- **OQ3 — Beyond Table.** Whether List and TreeList take the same
  `accessibility` slot. TreeList already exposes the tree view pattern by
  default, and List has no grid mode, so no current component needs it.

## Content boundary

This record does not duplicate consumer signatures, examples, the plugin
protocol, tree data behavior, selection or activation contracts, or shared
modality rules. It links to their owners.
