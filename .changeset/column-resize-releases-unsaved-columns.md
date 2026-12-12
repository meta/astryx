---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, every column the app does not save keeps its declared sizing, wherever it is declared or shown, and a cancelled drag gives each column back the sizes it had before the drag. Before, a column the app did not save stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`, and a cancelled drag cleared every column's declared width and floor.

@cixzhang
