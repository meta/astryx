---
'@astryxdesign/core': patch
---

[fix] Tooltip content that uses `Text`, inline `Code`, or icons colored by the primary, secondary or accent tokens, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the page's colors. The content takes the MediaTheme side of that surface, as Toast's does: the theme's dark-surface (or light-surface) tokens, picked from the theme and then from the painted surface. All of a tooltip's text, secondary and accent included, takes that side's one text color. Toast renders the same way as before; the two now share one implementation.

@cixzhang
