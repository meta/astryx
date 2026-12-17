---
'@astryxdesign/core': patch
---

[fix] With Core's default theme, an off Switch and the current page in Pagination now stand out from the page. The off track uses the control-edge color, and the current page uses the accent fill with its on-accent text, so each reaches 3:1 against the page in light and dark mode. A theme that sets `--color-background-gray` keeps its own off track, and a theme that sets `--color-neutral` keeps its own current page, whether it sets the token in its tokens, in an adaptation, or on the `switch` or `pagination-item` target.

@cixzhang
