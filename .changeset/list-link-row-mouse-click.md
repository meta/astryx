---
'@astryxdesign/core': patch
---

[fix] A List link row (`ListItem` with `href`) follows its link on a mouse or pen click in its padding or on non-interactive end content, instead of only from its label. A finger's tap in its padding also follows the link on a device whose primary pointer is fine, such as a touch-screen laptop; under a coarse primary pointer it already did. A control in the row keeps its own click, and a click on a List link row's padding inside a clickable card now follows the row's link instead of activating the card.

Reported by:

@duytbp
