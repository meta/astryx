---
'@astryxdesign/core': patch
---

[fix] Table: the column resize `maxWidth` now also holds for width-less and proportional columns, not only for a column declared with a pixel width. Widening a column stops at `maxWidth`. A column that is already wider can be resized freely until it is narrowed below the maximum. The column beside it is not limited.
@xkjr
