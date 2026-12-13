---
'@astryxdesign/core': patch
---

[fix] After a column resize in a Table with controlled `columnWidths`, every column the app does not save goes back to the sizing React last gave it, wherever it is declared or shown: its declared sizing when it sat there as the resize began, including a declared sizing a commit changed during the resize. A cancelled drag gives each column back the sizes it had when the drag began, with any size a commit changed during the drag. Before, a column the app did not save stayed at the width the drag gave it until a reload, through window resizes and a reset of `columnWidths`, and a cancelled drag cleared every column's declared width and floor.

@cixzhang
