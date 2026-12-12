---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, an unsaved flexible column with a resize handle and a resizable column shown after it, which sat at its declared sizing when the resize began, returns to that sizing once the app commits its new `columnWidths`. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`.

@cixzhang
