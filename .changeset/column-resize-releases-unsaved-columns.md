---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, a flexible column that is not the last one and that the app does not save keeps its declared sizing once the app commits its new `columnWidths`. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`. A flexible last column still keeps the dragged width.

@cixzhang
