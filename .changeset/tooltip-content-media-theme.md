---
'@astryxdesign/core': patch
---

[fix] Tooltip content that uses `Text`, inline `Code`, `Kbd`, or icons colored by the primary, secondary or accent tokens, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the page's colors. The content takes the theme's colors for that surface, as Toast's card does, in light and dark mode, including in a theme whose inverted surface is light in both modes. All of a tooltip's text outside inline code, plain strings, secondary and accent included, takes one text color; the surface does not restyle an inline code chip.

@cixzhang
