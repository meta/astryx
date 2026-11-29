---
'@astryxdesign/core': patch
---

[fix] SelectableCard: in forced colors (Windows High Contrast), a selected card now draws a 2px ring in the system Highlight color inside its edge, so the selection stays visible. Before, a selected card painted the same as an unselected one. The ring takes no space, so a toggle moves nothing, and it keeps Highlight under a theme that sets the card's border color. On a fixed-height card whose content scrolls, the ring scrolls with that content. Normal color modes are unchanged.

@cixzhang
