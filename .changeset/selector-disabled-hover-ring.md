---
'@astryxdesign/core': patch
---

[fix] `Selector`: after keyboard input, moving the mouse from an option onto a disabled one no longer makes the highlighted option draw the keyboard focus ring. A disabled option takes no highlight, so the option the mouse took keeps the fill alone until a key moves the highlight.

@cixzhang
