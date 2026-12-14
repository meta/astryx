---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, a column the app does not save goes back to its declared sizing, wherever it is declared or shown, including a declared sizing a commit changed during the resize, and a column the app saves takes the saved width. A column that still holds pixels from a resize made before the app passed `columnWidths` keeps the latest resize's pixels. A cancelled drag gives each column back the sizes it had when the drag began, with any size a commit changed during the drag. Before, a column the app did not save stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`, and a cancelled drag cleared every column's declared width and floor.

@cixzhang
