---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, a flexible column that has a resize handle, and that the app does not save, keeps its declared sizing once the app commits its new `columnWidths`. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`. A flexible column without a handle still keeps the dragged width: one with no resizable column after it in the plugin's `columns`, even where column settings shows it earlier.

@cixzhang
