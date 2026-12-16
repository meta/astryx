---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
---

[feat] Neutral uses its own palette for chart colors, inverted backgrounds, and tracks instead of inheriting Core's values. The existing token names stay the same. `neutralPalettes` includes brown and indigo, and palette generation uses Neutral's seeds for both. To keep Core's earlier colors in a Neutral-based theme, extend `neutralTheme` and set the affected tokens to Core's values.

@rubyycheung
