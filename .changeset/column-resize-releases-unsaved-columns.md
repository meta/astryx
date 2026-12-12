---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, a flexible column that the app does not save, that has a resize handle, and that another resizable column follows on screen keeps its declared sizing once the app commits its new `columnWidths`. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`. Other flexible columns still keep the dragged width: one without a handle (with no resizable column after it in the plugin's `columns`), and one shown as the last resizable column, including where column settings moves it there.

@cixzhang
