---
'@astryxdesign/cli': patch
---

[fix] `astryx theme build` keeps a single theme's `indicators` in the built module, as it keeps `icons`. Indicators it cannot import, such as one defined in the theme file, are left out with a warning.

@cixzhang
