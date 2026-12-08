---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, a flexible column that another resizable column follows, and that the app does not save, keeps its declared sizing once the app commits its new `columnWidths`. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`. A flexible column with no resizable column after it still keeps the dragged width.

@cixzhang
