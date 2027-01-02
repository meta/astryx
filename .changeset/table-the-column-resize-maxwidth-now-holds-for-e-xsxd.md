---
'@astryxdesign/core': patch
---

[fix] Table: the column resize `maxWidth` now also holds for width-less and proportional columns, not only for a column declared with a pixel width. Dragging or keyboard-resizing such a column stops at the maximum, and the neighbor column that the resize widens stops there too. A column that the layout already made wider than the maximum does not grow from its own boundary, can still be narrowed, and still takes the width its neighbor gives up. A saved width above the maximum is kept.
@xkjr
