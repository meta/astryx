---
'@astryxdesign/core': patch
---

[fix] Table: the column resize `maxWidth` now also holds for width-less and proportional columns, not only for a column declared with a pixel width. Dragging or keyboard-resizing such a column stops at the maximum, and so does the neighbor column that the resize widens. A width-less or proportional column the layout already makes wider than the maximum can still be resized freely, and so can the column beside it.
@xkjr
