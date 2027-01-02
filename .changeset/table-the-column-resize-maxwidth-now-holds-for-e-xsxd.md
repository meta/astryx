---
'@astryxdesign/core': patch
---

[fix] Table: the column resize `maxWidth` now holds for every column, not only a column declared with a pixel width. Dragging or keyboard-resizing a width-less or proportional column stops at the maximum, and the neighbor column that the resize widens stops there too. A column that the layout already made wider than the maximum does not grow from its own boundary, and can still be narrowed.
@xkjr
