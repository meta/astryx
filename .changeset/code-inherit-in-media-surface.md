---
'@astryxdesign/core': patch
---

[fix] `<Code color="inherit">` inside a `MediaTheme` surface, such as a Toast, now reads in every theme. The surface does not restyle the code chip, so inherited code text takes the chip's own primary text color, whatever the surrounding text's color is, instead of the surface's text, which drew dark text on a dark chip in Gothic.

@cixzhang
