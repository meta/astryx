---
'@astryxdesign/core': patch
---

[fix] `parseRgb`, `parseColor`, and `formatColor` enforce strict CSS `rgb()`/`rgba()` syntax, guard non-string inputs, clamp negative alpha to `0`, and serialize alpha values rounding to `1` as `#RRGGBB`

@KRISHNA-MANOHAR123
