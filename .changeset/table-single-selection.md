---
'@astryxdesign/core': patch
---

[feature] Table: pair `useTableSingleSelection` with `useTableSelectionState({selectionMode: 'single'})` to choose one row with radios instead of checkboxes. By default, Tab reaches the group once and arrows move the choice; with an active grid, Tab reaches the row, arrows move focus without choosing, and Space chooses the focused radio. A disabled row's radio can take focus but cannot be chosen.

@humbertovirtudes
