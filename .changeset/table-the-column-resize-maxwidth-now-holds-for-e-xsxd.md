---
'@astryxdesign/core': patch
---

[fix] Table: the column resize `maxWidth` now also holds for width-less and proportional columns, not only for a column declared with a pixel width. Resizing such a column wider stops at `maxWidth`. One that starts the resize wider can be resized freely until it is narrowed to the maximum or below. The column beside it is not limited by `maxWidth`.
@xkjr
