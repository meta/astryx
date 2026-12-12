---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, an unsaved flexible column with a resize handle and a resizable column shown after it returns to its declared sizing once the app commits its new `columnWidths`, when it sat at that sizing after the app's previous commit, no drag was cancelled since then, and that sizing did not change. Before, it stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`.

@cixzhang
