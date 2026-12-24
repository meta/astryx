---
'@astryxdesign/core': patch
'@astryxdesign/theme-gothic': patch
---

[fix] Tooltip: if your theme colors the tooltip itself, your colors stay; otherwise the theme's light or dark side decides. Everything inside a tooltip takes the side of the tooltip's fill, as the theme sets it. Text and icons take the tooltip's own text color, and buttons, badges, links, dividers and code chips take that side's colors. The side follows the page when it changes mode. A theme built with an earlier version has none of these rules; its tooltip text still takes the tooltip's own text color. The content now holds its children in one `display: contents` element. Gothic's inline code takes dark ink on a light surface.

@cixzhang
