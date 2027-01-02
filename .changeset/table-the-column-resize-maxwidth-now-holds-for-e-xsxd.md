---
'@astryxdesign/core': patch
---

[fix] Table: the column resize `maxWidth` now also holds for width-less and proportional columns, not only for a column declared with a pixel width. Dragging or keyboard-resizing such a column stops at the maximum, and so does the neighbor column that the resize widens, unless that neighbor is already wider than the maximum. A width-less or proportional column that is already wider than the maximum no longer grows from its own boundary, and can still be made narrower.
@xkjr
