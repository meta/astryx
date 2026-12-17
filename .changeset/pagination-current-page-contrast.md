---
'@astryxdesign/core': patch
---

[fix] With Core's default theme, the current page in Pagination now stands out from the page: it uses the accent fill with its on-accent text, which reaches 3:1 against the page in light and dark mode. A theme that sets `--color-neutral` keeps its own current page, whether it sets it in its tokens, in an adaptation, or on the `pagination-item` target.

@cixzhang
