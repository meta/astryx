---
'@astryxdesign/core': patch
---

[perf] In the document that loads Astryx, opening a menu, popover, hover card or other anchored layer restyles fewer elements. The entrance-side values are written on the layer and the elements directly inside it, so they no longer restyle every element inside the layer. Every Astryx layer's entrance is unchanged. Apply `layerAnimations` to the layer or its direct child; a deeper element is not guaranteed the landed side.

@cixzhang
