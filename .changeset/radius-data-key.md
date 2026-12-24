---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] Adds `--radius-data-key`, the corner radius of a filled chart data key: the 8 × 8 px square that names a series in a chart legend or tooltip. Its Core value is `2px`, and the theme's radius multiplier does not scale it, so the key stays a rounded square in every theme. A theme can set it through `tokens`, and `astryx docs tokens` and the theme template list it.

@marie-lucas
