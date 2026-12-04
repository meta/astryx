---
'@astryxdesign/core': patch
---

[fix] `<Code color="inherit">` on an inverted surface, such as in a Toast, now reads in every theme. Inline code keeps the page's chip there, so inherited code text takes the chip's own text color instead of the surface's, which drew dark text on a dark chip in Gothic.

@cixzhang
