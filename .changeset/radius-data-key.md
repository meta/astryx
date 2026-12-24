---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] Adds `--radius-data-key`, the corner radius of a filled chart data key: the 8 × 8 px square that names a series in a chart legend or tooltip. Its Core value is `2px`, and the theme's radius multiplier does not scale it, so the multiplier never turns the key into a circle. A theme can set it through `tokens`, and `astryx docs tokens` and the theme template list it. Swift code that builds `RadiusTokens` by hand passes the new `dataKey:` argument.

@marie-lucas
