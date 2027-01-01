---
'@astryxdesign/core': patch
---

[fix] `parseRgb` and `parseColor` return `null` for malformed `rgb()`/`rgba()` strings and non-string input; `formatColor` clamps negative alpha to `0` and serializes alpha that rounds to `1` as `#RRGGBB`

@KRISHNA-MANOHAR123
