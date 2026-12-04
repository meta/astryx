---
'@astryxdesign/core': patch
---

[fix] Tooltip content that uses `Text`, inline `Code`, `Kbd`, or icons colored by the primary, secondary or accent tokens, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the page's colors, in every shipped theme and with no theme. The content takes the theme's colors for that surface, as Toast's card does, in light and dark mode. A theme that repaints the `tooltip` target or writes its colors in `hsl()` gets content that reads on its surface. Two custom-theme shapes still draw unreadable tooltip text: an error-inverted surface that turns light on a dark page while the inverted surface stays dark, and a translucent surface; no shipped theme has either. Theme color parsing also reads `hsl()` and `hsla()`, so a Toast whose theme writes its card in `hsl()` picks its first-paint side by its colors. A tooltip's plain strings and its text and icons colored by the primary, secondary or accent tokens take one text color; the surface does not restyle an inline code chip.

@cixzhang
