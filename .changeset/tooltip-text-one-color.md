---
'@astryxdesign/core': patch
---

[fix] Tooltip: text and icons in the primary, secondary and accent roles inside a tooltip, and inline code, now take the tooltip's own text color. Before, a `Text`, an icon or accent text in a tooltip drew in the page's text colors on the tooltip's inverted surface, so in light mode it was dark on dark and could not be read. Disabled, status and palette colors keep their own.

@cixzhang
