---
'@astryxdesign/core': patch
---

[fix] SelectableCard: in forced colors (Windows High Contrast), a selected card now draws a 2px border in the system Highlight color on its own edge, so the selection stays visible, also when a fixed-height card scrolls. The padding gives up the same 2px, so the content does not move; a card with zero padding has none to give up, so its content area loses 2px on each side. A theme that sets the card's border color keeps owning it. Before, a selected card painted the same as an unselected one. Normal color modes are unchanged.

@cixzhang
