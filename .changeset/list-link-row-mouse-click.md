---
'@astryxdesign/core': patch
---

[fix] On a device whose primary pointer is fine, such as a desktop or a touch-screen laptop, a List link row (`ListItem` with `href`) follows its link on a mouse, pen or finger click in its padding or on non-interactive end content, instead of only from its label, and inside a clickable card that click follows the row's link instead of activating the card. Under a coarse primary pointer, such as a phone or tablet, every pointer's click there already did. A control in the row keeps its own click.

Reported by:

@duytbp
