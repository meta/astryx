---
'@astryxdesign/core': patch
---

[fix] ProgressBar looks and moves the same on every device. Under a touch (coarse) pointer the fill no longer draws at least 16 px or hides at zero, and a value change no longer moves on its own linear timing: the fill draws its true length (3% of a 370 px bar is 11 px, as with a mouse) and moves on the theme's duration and easing, as it already did with a mouse. A mark past the value sits on the track under a finger too.

@cixzhang
