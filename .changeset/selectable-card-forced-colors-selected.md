---
'@astryxdesign/core': patch
---

[fix] SelectableCard: in forced colors (Windows High Contrast), a selected card now draws a 2px border in the system Highlight color on its own edge, so the selection stays visible, also when a fixed-height card scrolls. The content does not move. Before, a selected card painted the same as an unselected one. Normal color modes are unchanged.

@cixzhang
