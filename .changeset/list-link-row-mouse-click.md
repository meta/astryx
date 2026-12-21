---
'@astryxdesign/core': patch
---

[fix] A List link row (`ListItem` with `href`) follows its link on a mouse or pen click in its padding or on non-interactive end content, as a tap already did, instead of only from its label. A control in the row keeps its own click, and a mouse or pen click on a List link row's padding inside a clickable card now follows the row's link instead of activating the card.

Reported by:

@duytbp
