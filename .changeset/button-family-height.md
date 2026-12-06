---
'@astryxdesign/core': patch
---

[fix] Button, IconButton, ToggleButton and the members of ButtonGroup and ToggleButtonGroup share one control height: a member's minimum height is its size's element-size token, its block padding is what the token leaves around one label line, and a member whose label fits one line is exactly the token at every text size, zoom level and theme. A caller's `minHeight` in `xstyle` replaces the token; `height` alone no longer goes below it, so a Button sized smaller with `height` also needs `minHeight`.

@cixzhang
