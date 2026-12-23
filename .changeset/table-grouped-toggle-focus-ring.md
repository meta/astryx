---
'@astryxdesign/core': patch
---

[fix] Table: under keyboard focus, the grouped-rows toggle draws the theme's shared focus ring, like the tree table's toggles, instead of the browser's default outline. The ring sits inside the toggle's box, so the table's scroll region doesn't cut it off at the start edge.

@cixzhang
