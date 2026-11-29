---
'@astryxdesign/core': patch
---

[fix] SelectableCard: in forced colors (Windows High Contrast), a selected card now draws a 2px border in the system Highlight color on its own edge, so the selection stays visible, also when a fixed-height card scrolls. Before, a selected card painted the same as an unselected one. The border takes its own space, so under forced colors a selected card is up to 2px larger on each side. A theme that sets the card's border color keeps owning it. Normal color modes are unchanged.

@cixzhang
