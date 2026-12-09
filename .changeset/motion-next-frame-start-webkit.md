---
'@astryxdesign/core': patch
---

[fix] Swipe actions on `Item` and `ListItem`: when a tap, Escape or a press outside the row closes an open row, the close now starts on the first frame after that input in WebKit too. WebKit could give the close a start time earlier than that first frame, so its first frame showed it part-way along its curve. (#14593)
@vjeux
