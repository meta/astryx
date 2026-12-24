---
'@astryxdesign/core': patch
---

[fix] A finger's press no longer changes the containing block of a Button's own pseudo-elements. With `position: static` and `transform: none` through `xstyle`, a Button's `::after` can cover a row as its tap target. That target now holds through the press and its release: in Chrome, a finger's tap on the row outside the Button activates the Button again, where it did nothing. Under a finger, its press now tints the whole row, a press on the Button included. An ordinary Button looks and responds as before.

@vjeux
