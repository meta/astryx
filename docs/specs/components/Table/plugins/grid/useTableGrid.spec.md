---
schema_version: 3
template_version: 4
kind: module
id: module:Table/useTableGrid
authority: archived
archive_reason: superseded
superseded_by: module:Table/TableAccessibility
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility, interaction]
verified_by: [scripts/check-knowledge.mjs]
parent_component: component:Table
references:
  [
    spec:AST-020,
    spec:AST-009,
    spec:AST-058,
    architecture:interaction-modality,
    architecture:internationalization,
    architecture:list-windowing,
    architecture:public-component-api,
    module:Table/useTableActivation,
    module:Table/useTableRowsVirtualization,
    component:TreeList,
  ]
---

# useTableGrid module contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | New opt-in plugin hook `useTableGrid()`, which takes no arguments and returns a `TablePlugin`. No Table protocol field changes.                                                                                                                                                                     |
| Behavior                | A flat data table becomes an APG grid with row focus: one Tab stop for the body rows, Up and Down between rows, Home, End and the Page keys, and the inline-end and inline-start arrows into and out of a row's cell controls.                                                                      |
| End-user impact         | Keyboard and screen-reader users move through a flat table's rows with arrow keys from one Tab stop, instead of tabbing through every row or every control in it. Tables without the plugin are unchanged.                                                                                          |
| Builder impact          | One extra plugin entry and an explicit unique `idKey`. Adopting it changes the table's role to `grid`, makes the body rows one Tab stop and takes the controls in body product rows out of the Tab order; tests that query `role="table"` query `grid`.                                             |
| Compatibility/readiness | Additive and opt-in; omitting the plugin preserves every released table behavior. Implementation and release verification are separate.                                                                                                                                                             |
| Review checks           | Reject a second Tab stop among body rows, a body product row's control left in the Tab order, Left and Right not mirrored under RTL, a whole-row owner claim, a handled Enter or Space on a row, a focus move re-rendering the body, or a new protocol field.                                       |
| Governing rules         | `spec:AST-020` FR15 (adopt a pattern where the part acts as one composite); `architecture:internationalization` INV11 (direction from the DOM); `architecture:interaction-modality` INV1, INV3, INV4; `architecture:react-component-runtime` INV19 (DEC-5); `component:Table` FR1, FR9, FR16, FR17. |

This table is a review projection; the body below is authoritative.

## Intent

`useTableGrid` gives a flat data table the WAI-ARIA grid semantics and a
row-focus keyboard model. The table is one composite control: its body rows
share one Tab stop, Up and Down move between rows, and the controls inside a
row's cells are reached with the inline-end arrow. The module owns the grid
role, the roving Tab stop, the key model and focus preservation. It owns no row
action: Enter and Space on a row belong to a later row owner, such as
`module:Table/useTableActivation`.

## Compatibility and migration

- Released default preserved: yes. A Table without this plugin renders and
  behaves exactly as without it.
- Compatibility class: additive opt-in plugin hook.
- Adopting the plugin changes three observable things for a flat table: the
  `<table>` role is `grid`; the body rows hold one Tab stop in place of each
  row's own stop (activation) and each stop of a control in a body product
  row; those controls are reached with the inline-end arrow and leave with the
  inline-start arrow, Up, Down or Escape (FR3–FR5). Header controls keep their
  Tab stops.
- Migration decision: DEC-1.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `grid` role on the Table element and the computed `row`, `gridcell` and
  `columnheader` exposure inside it while active.
- The roving Tab stop across body product rows, the tab order of controls
  inside body product rows while active, the row and cell-control key model, the row
  focus ring, and focus preservation across data changes.

**Does not own / non-goals**

- Aggregate plugin protocol, ordering and composition, row-model admission, the
  Scroll region's own Tab stop (`component:Table` FR1) and the focus owner for
  removed loading and windowed rows (`component:Table` FR22) — owned by
  `component:Table`.
- Row actions: activation and its Enter and Space keys —
  `module:Table/useTableActivation`. Selection state, `aria-selected` and the
  selection controls — the selection plugin (`component:Table` FR6,
  `component:TableRow` FR5).
- Tree tables and their treegrid semantics, and every other non-flat row model
  (FR1).
- Focus moving cell by cell, a focusable cell without a control, and an editing
  mode for editable controls inside cells; FR5 leaves an editable control its
  own keys and moves between a row's controls with Tab.
- Keyboard range selection (Shift with an arrow, Control+A). Shift chords pass
  through (FR6); each row's selection checkbox is the keyboard path to
  selection (FR10).
- Row windowing of grid tables (FR1).
- Keyboard and pointer modality detection — `architecture:interaction-modality`.

## Public API and concepts

| Concept           | Closed values or states                                                                                                               | Meaning                                                   | Default                                  | Owner                       | Stability                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------- | --------------------------- | --------------------------- |
| Plugin            | `useTableGrid()` returning a `TablePlugin`                                                                                            | Opt-in grid semantics and keyboard model for a flat table | Absent: native table                     | `module:Table/useTableGrid` | Additive from first release |
| Activity          | `active`, `inert`                                                                                                                     | Whether the plugin contributes anything to the render     | Derived (FR1)                            | `module:Table/useTableGrid` | Stable                      |
| Row stop          | One body product row key                                                                                                              | The row that holds `tabindex=0`                           | First body product row                   | `module:Table/useTableGrid` | Stable                      |
| Focus location    | `row`, `control` (a focusable element in a body product row's cell), outside                                                          | What the key model applies to                             | Outside                                  | `module:Table/useTableGrid` | Stable                      |
| Cell control kind | `press` (button, link, checkbox, radio, menu trigger), `editable` (text entry, contenteditable, select, slider, spinbutton, combobox) | Whether arrow keys belong to the grid or to the control   | Derived from the element's role and type | `module:Table/useTableGrid` | Stable                      |

Consumer signatures and examples belong in `useTableGrid.doc.mjs`.

## Behavioral contract

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                                              | Draft review state |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------ |
| FR1  | The plugin declares `rowModel: 'flat'` and no whole-row owner (`component:Table` FR17). It is active only when Table renders in data mode, the admitted row model is `flat`, every row has valid unique canonical identity from an explicit `idKey` (`component:Table` FR16), Table admits no row windowing and the caller passes no explicit Table `role`. Otherwise every transform is a pass-through and the table renders as without the plugin. Data mode with another row model, missing, invalid or duplicate row identity, admitted row windowing or an explicit caller `role` emits one development diagnostic. Its position in the named plugin record does not change its output (`component:Table` FR9).                                                                                                                                                                                                                                                                                                                                                                | DEC-1; `component:Table` FR9, FR17, FR18                                           | human decision     |
| FR2  | While active, the Table element has `role="grid"` and keeps the Table's own accessible name (`component:Table` FR1). Header rows compute to `row` with `columnheader` cells; body rows compute to `row` with `gridcell` cells, and a cell the caller marks as a row header computes to `rowheader`. The plugin adds no row `aria-label`: a row's name comes from its cells. An active grid without an accessible name emits one development diagnostic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | APG Grid roles; `spec:AST-020` FR15                                                | verify             |
| FR3  | Exactly one body product row has `tabindex="0"`; every other body product row has `-1`. The empty-state row and synthetic rows never take the stop. The empty-state row is outside the grid: its controls keep their Tab stops, and with no body product rows no row holds a stop. The stop starts on the first body product row and moves to whichever row, or control inside a row, receives focus by key, pointer or script. Focusable elements inside the cells of body product rows have `tabindex="-1"` while the plugin is active, and get back the caller's value when it becomes inert or unmounts. Header controls (sort, select-all) and the Scroll region keep their own Tab stops. Tab from a row leaves the grid, and so does Tab from a cell control in a row with no editable control; FR5 sets Tab in a row that holds an editable control. Shift+Tab from a cell control in a row with no editable control moves to its row, and Shift+Tab into the grid from after it lands on the stop row.                                                                     | APG Grid, one composite Tab stop; `spec:AST-020` FR15; `component:Table` FR1       | human decision     |
| FR4  | With focus on a body row: Down and Up move to the next and previous body product row, stopping at the ends. The inline-end arrow moves focus to the row's first cell control in DOM order and does nothing when the row has none. The inline-start arrow does nothing. Home and End, and Control+Home and Control+End, move to the first and last body product rows. The plugin does not handle Enter or Space on a row: they reach the row's later handlers, such as activation, with no default prevented.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | APG Grid keyboard; DEC-2, DEC-3                                                    | human decision     |
| FR5  | With focus on a press cell control: the inline-end and inline-start arrows move to the next and previous control in the same row; the inline-start arrow on the row's first control moves focus to the row; the inline-end arrow on its last control does nothing. Home and End move to the row's first and last controls. Up and Down move focus to the previous and next body product row. Control+Home and Control+End move to the first and last body product rows. Escape moves focus to the row. Enter and Space belong to the control. With focus on an editable cell control, every arrow, Home, End, Page and printable key belongs to the control; Escape the control does not consume moves focus to the row. In a row that holds an editable cell control, Tab and Shift+Tab on any of the row's cell controls move to the next and previous control in the same row; Tab from the row's last control leaves the grid as in FR3, and Shift+Tab from its first control moves focus to the row.                                                                           | APG Grid cell keys; `spec:AST-058` FR5; DEC-2, DEC-4                               | human decision     |
| FR6  | The plugin handles a key only when it is unmodified, or modified only by Control for Home and End or by Shift for Tab on a cell control in a row that holds an editable control (FR5), when no earlier handler prevented its default, and when its target is the focused row or a control inside that row's cells. It prevents the default of every key it handles. Keys from portalled content, Alt or Meta chords, other Shift chords and printable characters pass through. The grid has no typeahead. With focus on a body row, PageUp and PageDown move focus up or down by the number of body rows that fit in the rows' visible block size, at least one, stopping at the first and last body product rows. The visible block size is the part of the viewport that the Scroll region and every scrolling ancestor leave visible, so a page-scrolled table moves by the rows on screen. With `module:Table/useTableStickySections`, a header or footer section the plugin makes sticky is not part of that visible block size. On a cell control they belong to the control. | APG Grid has no typeahead; APG Grid Page keys                                      | verify             |
| FR7  | A focused row keeps focus across sort, filter, label and other data changes while its row stays in the data; the row is the same row when its canonical key (`component:Table` FR16) is the same. When the row holding focus or the stop leaves the data, they move to the row now at its position, else the previous row. With no body product rows left while focus was inside the removed rows, focus moves to the named Table Scroll region with `preventScroll`; the plugin gives the region temporary programmatic-only focusability when it has no sequential stop. Focus moves only if it was inside the removed row; a caller who already moved focus keeps it there. The stop moves without moving focus when focus is elsewhere.                                                                                                                                                                                                                                                                                                                                         | `component:Table` FR16; `component:TreeList` AR2                                   | verify             |
| FR8  | The inline-end and inline-start arrows resolve from the computed direction of the grid element at the time of the key press: Right is inline-end in a left-to-right region and Left is inline-end in a right-to-left region. Up, Down, Home, End and Escape do not depend on direction. No render-time direction value drives the key model.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `architecture:internationalization` INV11; shared focus hooks' direction detection | verify             |
| FR9  | A pointer press on a row's non-interactive area moves focus and the stop to that row and shows no focus ring after pointer input. Touch input needs no key; no state is revealed only on hover. Moving focus to a row scrolls it into view through native focus.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `architecture:interaction-modality` INV1, INV4                                     | verify             |
| FR10 | A selection checkbox in a body cell is a press cell control (FR5); Space on a row does not toggle selection. Composed with `module:Table/useTableActivation`, Enter and Space on a focused row request activation as activation defines, and activation keeps this plugin's row `tabindex` values (`module:Table/useTableActivation` FR7). Composition with a non-flat row model, such as tree rows, expanded detail panels or grouped rows, makes the plugin inert (FR1) with one development diagnostic. The selection plugin keeps its row state as without the grid (`component:TableRow` FR5); this plugin writes no `aria-selected` and no `aria-multiselectable` (AR1).                                                                                                                                                                                                                                                                                                                                                                                                      | `component:Table` FR17; DEC-3                                                      | human decision     |

### Transformation and precedence order

- **ORD1 — Admission.** Table resolves row model, windowing and data mode
  (`component:Table` FR17, FR18); the plugin then decides activity (FR1) before
  it contributes any attribute or handler.
- **ORD2 — Row props.** The plugin adds `tabIndex` and its key and focus
  handlers to the accumulated body-row props. Earlier handlers run first and
  their `preventDefault` skips the plugin (FR6). An earlier row `tabIndex`,
  including activation's default, is replaced while active and restored when
  inert.
- **ORD3 — Key resolution.** Classify the target (row, press control, editable
  control, outside), resolve direction from the DOM (FR8), then apply FR4 or
  FR5. An editable control's own key handling precedes the plugin.

### Performance and resources

- **PR1 — Inert costs nothing.** An inert plugin adds no attributes, handlers,
  listeners or observers.
- **PR2 — Focus moves are local.** A focus or stop move re-renders at most the
  two rows whose `tabindex` changes; it never re-renders the body.
- **PR3 — No body scans per key.** A key press reads only the body row sequence
  and the focused row's controls; PageUp and PageDown also read the visible
  block size and the block sizes of the rows the move passes (FR6). Cell-control
  `tabindex` management runs when a row's cells mount or change, never on each
  focus move, and adds no document-level listener.
- **PR4 — Separate import.** The plugin is a separate import, so a Table without
  it ships none of its code; its own code stays within 4 KB minified and
  gzipped.

## Accessibility contract

- **AR1 — The flat table adopts the APG Grid pattern** (`spec:AST-020` FR15) as
  one composite control, with row focus: role, accessible name, one Tab stop
  and the row keys of FR4. Named exceptions: rows take focus in place of
  cells, cells without a control never take focus, and a row's cell controls
  are its only focusable descendants (DEC-2); the header row is outside the
  roving set and its controls keep their Tab stops; the Scroll region keeps its
  own stop while it overflows (`component:Table` FR1); with the selection
  plugin composed, the grid has no `aria-multiselectable` and an unselected row
  has no `aria-selected="false"`. Each row's selection checkbox exposes its
  checked state, and the selection plugin owns `aria-selected`
  (`component:TableRow` FR5). Neither plugin can learn that the other is active
  without a new Table protocol field, which this module does not add. The
  pattern supports WCAG 2.2 success criteria 1.3.1 Info and Relationships,
  2.1.1 Keyboard, 2.4.3 Focus Order and 4.1.2 Name, Role, Value; AR2 supports
  2.4.7 Focus Visible and 2.4.11 Focus Not Obscured (Minimum).
- **AR2 — Visible focus.** A focused row paints an inset ring in the shared
  focus ring color and width, fully visible over pinned cells and at the first
  and last rows, after keyboard input only (`architecture:interaction-modality`
  INV1, INV3). The row's cells draw it, so a pinned cell keeps its part of the
  ring; under forced colors the row draws it as its outline. A cell control
  paints its own ring.
- **AR3 — Exposure, not phrasing.** Computed accessibility-tree role, name and
  focus establish the contract. No live region is added and no particular
  spoken phrase is promised; real assistive-technology evidence follows
  `spec:AST-009` only for a recorded divergence.

## Design relationships

| Anatomy or state | Design requirement                         | Representation authority | Module contract |
| ---------------- | ------------------------------------------ | ------------------------ | --------------- |
| Focused row      | Shared focus ring, inset, on the whole row | Prescribed: shared ring  | AR2             |

## Parent and system relationships

- `component:Table` owns the plugin protocol, named ordering, row-model
  admission, windowing admission, the Scroll region stop and the focus owner
  for removed loading and windowed rows. This module adds no protocol field.
- `module:Table/useTableActivation` owns the row action. It runs after this
  module's handlers and keeps this module's row `tabindex` values.
- A tree table's treegrid semantics and keys are outside this module; this
  module's row keys are the flat-table subset of a row-focus treegrid: the same
  Tab stop, Up, Down, Home, End, Page, inline-end, inline-start and Escape
  rules, without levels, expansion or a parent row.
- `spec:AST-020` FR15 governs pattern adoption; `component:TreeList` AR2 is the
  focus-repair precedent; `spec:AST-058` FR5 is the in-row control precedent
  (inline-end arrow, no Tab stop).

## Verification map

| Contract | Verification                                                            | Representative states                                                                                                                                        | Mutation or failure expectation                                                                                                                                    |
| -------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1      | Plugin unit tests                                                       | Flat data; children mode; tree, detail and grouped plugins; admitted row windowing; missing and duplicate `idKey`; caller `role`; both plugin orders         | Any attribute or handler while inert, a missing diagnostic, or order-dependent output fails                                                                        |
| FR2, AR3 | Unit DOM assertions plus a real-Chromium accessibility-tree check       | Named and unnamed tables; header row; row header cell                                                                                                        | A `table` role, a missing name, a row `aria-label`, or a missing diagnostic fails                                                                                  |
| FR3      | Unit tabindex assertions plus a real-browser Tab walk                   | Initial stop; stop after click, key and script focus; checkbox, button and text-field cells; empty data with an empty-state action; plugin removed           | Two `tabindex=0` rows, a stop on the empty-state row, a cell control in the Tab order, or a caller value not restored fails                                        |
| FR4–FR6  | Unit key tests for every key, and a real-Chromium keyboard walk         | First and last rows; first and last controls; editable control and Tab between controls; PageUp and PageDown; modifiers; portalled menu; activation composed | A missing move, a wrap, a Page move by other than the rows on screen, a prevented Enter or Space on a row, typeahead, or a handled modified key fails              |
| FR7      | Unit focus tests plus a real-Chromium reorder walk                      | Sort, reverse, a row moved to the end, filter, delete of the focused row, delete of the last row, empty data, caller-moved focus                             | Focus on `body`, a stolen caller focus, or a stop on a removed row fails                                                                                           |
| FR8      | Unit tests under `dir="rtl"` on an ancestor and a real-browser RTL walk | Provider direction disagreeing with the DOM `dir`                                                                                                            | Keys following provider direction instead of the DOM, or unmirrored arrows, fail                                                                                   |
| FR9, AR2 | Real-Chromium pointer, focus-ring and forced-colors checks              | Pointer then key; pinned first column scrolled; first and last rows; forced colors                                                                           | A ring after pointer input, a ring clipped by a pinned cell or the viewport edge, or no ring under forced colors fails                                             |
| FR10     | Unit composition tests                                                  | Selection plugin; activation plugin in both orders; row expansion; tree data; grouped rows                                                                   | Space toggling selection, a blocked activation, an `aria-selected` or `aria-multiselectable` written by this plugin, or an active grid over a non-flat model fails |
| PR1–PR4  | Render-count unit test and a bundle-size measurement                    | Focus move across rows; inert plugin; Table without the plugin                                                                                               | A row re-rendered by a focus move, any inert work, or own code over 4 KB min+gzip fails                                                                            |

## Decision log

### DEC-1 — An opt-in plugin for flat tables

**Reference:** `module:Table/useTableGrid/DEC-1`
**Decider:** pending

Grid semantics change a table's role and its Tab order, so a caller chooses
them by composing this plugin; a Table without it keeps every released
behavior. The plugin covers the flat row model only. Tree tables, grouped rows
and expanded detail rows have their own structure, and row windowing can
unmount the stop row, so the plugin is inert there. Rejected: a grid role and
roving rows built into Table by default, because that changes every table's
Tab order without the caller choosing it.

### DEC-2 — Row focus; the inline-end arrow enters the row's cell controls

**Reference:** `module:Table/useTableGrid/DEC-2`
**Decider:** pending

Rows take focus, and cells without a control never do, so a flat table and a
row-focus tree table share one keyboard model. The inline-end arrow on a row
lands on the row's first cell control, as the option-action cell is reached in
`spec:AST-058` FR5. This keeps cell controls operable once they leave the Tab
order. Rejected: cell-by-cell focus, because a flat table and a tree table would
then move differently.

### DEC-3 — The grid owns movement, not a row action

**Reference:** `module:Table/useTableGrid/DEC-3`
**Decider:** pending

The plugin moves focus and claims no whole-row owner, so it composes with row
activation: Up and Down move through the rows, and Enter or Space on the
focused row activates it. Enter and Space on a row pass through without a
prevented default. Selection stays on its checkbox, reached with the inline-end
arrow.

### DEC-4 — Escape returns from a cell control; no F2

**Reference:** `module:Table/useTableGrid/DEC-4`
**Decider:** pending

Escape, the inline-start arrow from the first control, Up and Down all return
focus to rows. The APG Grid pattern uses Enter or F2 to enter a cell's own
interaction only where cells take focus; here rows take focus, Enter belongs to
the row's owner (DEC-3), and no current Astryx grid record uses F2.

### DEC-5 — The grid keeps its own focus controller

**Reference:** `module:Table/useTableGrid/DEC-5`
**Decider:** pending

The plugin's focus and keyboard code is longer than the 300 lines after which
`architecture:react-component-runtime` INV19 asks for a shared engine, and no
shared engine fits. `useListFocus` treats a list that does not scroll itself as
End and Home for the Page keys, so a page-scrolled table would jump to its last
row; it repairs no focus when the focused item leaves, and it has no entry into
an item's own controls. `useTreeFocus` moves through expandable tree items, and
`useGridFocus` moves between cells, not rows. The controller reuses Core's
focusable-element selector, its DOM direction read and its focus-repair
helpers for removed content.

Rejected: building the grid on `useListFocus`, which would need Page keys for
page-scrolled containers, focus repair and child-control entry added to every
list that uses it.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, the Table
plugin protocol or ordering, row-model or windowing admission, current audit
results, implementation steps, or shared modality and direction rules. It links
to their canonical owners.
