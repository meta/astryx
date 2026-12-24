---
'@astryxdesign/core': patch
'@astryxdesign/theme-gothic': patch
---

[fix] Tooltip: if your theme colors the tooltip itself (`background`, `backgroundColor` or `color`, or a `--color-text-*` or `--color-icon-*` role in its top-level `tooltip` rules), your colors stay; otherwise the theme's light or dark side decides. Everything inside a tooltip takes the side of the tooltip's fill, as the theme sets it. Text and icons in the primary, secondary and accent roles take one color, the side's primary text color, and buttons, badges, links, dividers and code chips take that side's colors. The side follows the page when it changes mode. A theme built with an earlier version has none of these rules: its tooltip text still takes the tooltip's own text color, and its `@light` and `@dark` component blocks do not reach inside a tooltip until the theme is rebuilt. A tooltip color set only inside an adaptation, `onDark` or `onLight` rule does not count: there the side decides. The content now holds its children in one `display: contents` element. Gothic's inline code takes dark ink on a light surface. On every media surface (`MediaTheme`, Toast and tooltips), a primary control's label takes the other side's content colour.

@cixzhang
