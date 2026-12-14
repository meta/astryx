---
'@astryxdesign/core': patch
---

[fix] Table column resize: after a resize, a flexible column the resize did not move keeps its declared share of the row, and a flexible last column keeps taking the room the other columns leave, in controlled and uncontrolled tables. A cancelled drag gives every column back the sizes it had before the drag, a saved width or an earlier resize's width included; before, it cleared them. A column the resize moved, and a pixel last column, keep the resize's pixels, as before.

@cixzhang
