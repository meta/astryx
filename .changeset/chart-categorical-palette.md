---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Astryx Charts, legacy Lab Charts, and Vega-Lite charts that use the Astryx defaults assign series colors in this order: Blue, Pink, Brown, Indigo, Orange, Cyan, Red, Teal, Purple, and Green. React Native keeps its existing order. Only Neutral changes its chart color values: all ten chart tokens keep their names and use the reviewed Neutral shades. Core and other themes keep their previous token values. Charts that need their previous series colors can assign explicit colors.

@rubyycheung
