---
'@astryxdesign/core': patch
---

[fix] List: in a reorderable row with `onClick` or `href` and no caller-supplied `role`, or with a delegated control, a mouse or pen press on the Reorder handle no longer paints the whole row as pressed; the row keeps its hover paint, as for a press on any other nested control that does not activate the row. Item's press rule now runs before a nested control can stop the press.

@cixzhang
