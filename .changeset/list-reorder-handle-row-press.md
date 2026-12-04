---
'@astryxdesign/core': patch
---

[fix] List: in a reorderable row with `onClick`, `href` or a delegated control and no caller-supplied `role`, a mouse or pen press on the Reorder handle no longer paints the whole row as pressed; the row keeps its hover paint, as for a press on any other control inside it. Item's press rule now runs before a nested control can stop the press.

@cixzhang
