---
'@astryxdesign/core': patch
---

[feature] `useTableCellPlaceholder` shows a placeholder in each cell of your own columns in a data-driven Table while it is still loading, and the cells that are ready show their values. A cell is loading while `isPending` returns true for it, or while its content suspends. The placeholder sits inside the cell, so the cell keeps its attributes, and screen readers read it as loading. Columns that Table's built-in plugins add, such as the selection column, are never pending and keep their controls.

@humbertovirtudes
