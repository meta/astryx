---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, a flexible column with a resize handle that is not the last resizable column on screen, and whose width the app does not save, returns to its declared sizing once the app commits its new `columnWidths`. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`.

@cixzhang
