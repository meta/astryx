---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[fix] BottomSheet's named heights (`hug`, `capped`, `tall`) and a touch sheet's detents now follow the small viewport (`svh`), so an open sheet no longer changes height while a mobile browser's toolbar collapses or expands. A real resize, such as a rotation or a split screen, still resizes it.

@bezabyte
