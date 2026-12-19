---
'@astryxdesign/core': patch
---

[feature] Table: `useTableSingleSelection` is a selection plugin for tables where a person chooses exactly one row. Each selectable row shows a radio instead of a checkbox, and the radios of one table form one radio group with one Tab stop, where the arrow keys move the choice, except that an arrow onto a disabled row's radio moves only the focus. The header shows no select-all box. Pair it with `useTableSelectionState({selectionMode: 'single'})`, which replaces the selection with the chosen row's key on each choice. Row highlighting, `aria-selected`, the `selected` theme state and `TableSelectionToolbar` work as they do with checkboxes. Tables that use `useTableSelection` render and behave as before and load none of the radio code; its config gains an optional `selectionMode`, which `useTableSelectionState` passes on, and it warns in development when that is `'single'`.

@humbertovirtudes
