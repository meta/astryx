---
'@astryxdesign/core': patch
---

[fix] Swipe actions on `Item` and `ListItem`: under Reduce Motion with a coarse primary pointer, as on a phone, when a tap, Escape, a press outside the row or a tap on one of its actions settles an open row, its cross-fade starts on the first frame after that input even when WebKit dates its start earlier, which WebKit can do at times. An early start shows the cross-fade's first frame part-way through. (#14593)
@vjeux
