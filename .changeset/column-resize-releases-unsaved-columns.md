---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, a flexible column the app does not save keeps its declared sizing. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`.

@cixzhang
