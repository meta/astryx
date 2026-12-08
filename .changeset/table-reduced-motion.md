---
'@astryxdesign/core': patch
---

[fix] Table: when the person asks for reduced motion, a row's hover fill, a pinned cell's copy of it, and the row-expansion toggle's color now change at once, and with a mouse or trackpad the pinned columns' edge shadow does too. On touch, the edge shadow keeps its short fade. Before, the fills and the toggle faded over the fast duration, and the edge shadow over 150 ms. Without reduced motion, nothing changes.

@cixzhang
