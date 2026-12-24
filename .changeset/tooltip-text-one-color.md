---
'@astryxdesign/core': patch
'@astryxdesign/theme-gothic': patch
---

[fix] Everything inside a tooltip takes the side of the tooltip's fill: its text in one readable color, and its buttons, badges, links and code chips in that side's colors, as they would on a page of that mode. The theme decides the side, so it follows the page when the page changes mode. A theme built before this version keeps the tooltip's text readable in the tooltip's own text color. Gothic's inline code takes dark ink on a light surface.

@cixzhang
