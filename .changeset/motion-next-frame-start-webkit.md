---
'@astryxdesign/core': patch
---

[fix] Swipe actions on `Item` and `ListItem`: under Reduce Motion with a coarse primary pointer, as on a phone, when a tap, Escape, a press outside the row or a tap on one of its actions settles an open row, its cross-fade now starts on the first frame after that input in WebKit too. WebKit could give the cross-fade a start time earlier than that first frame, so its first frame showed it part-way through. (#14593)
@vjeux
