---
'@astryxdesign/core': patch
---

[fix] In Chrome, a finger's press no longer changes the containing block of a Button's own pseudo-elements. With `position: static` and `transform: none` through `xstyle`, a Button's `::after` can cover a row as its tap target. In Chrome, that target now holds through a finger's press and its release, so a tap on the row outside the Button activates the Button again, where it did nothing, and the press tints the whole row, a press on the Button included. An ordinary Button in Chrome looks and responds as before.

@vjeux
