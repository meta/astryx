---
'@astryxdesign/core': patch
---

[fix] A List link row (`ListItem` with `href`) follows its link on a mouse or pen click in its padding or on non-interactive end content, as a tap already did, instead of only from its label. A control in the row keeps its own click, and a clickable container around the list no longer takes a click on the row.

Reported by:

@duytbp
