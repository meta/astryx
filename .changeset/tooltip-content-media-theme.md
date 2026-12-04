---
'@astryxdesign/core': patch
---

[fix] Tooltip content that uses `Text`, inline `Code`, `Kbd`, or icons colored by the primary, secondary or accent tokens, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the page's colors, in every shipped theme and with no theme. The content takes the theme's colors for that surface, as Toast's card does, in light and dark mode. Two custom-theme shapes still draw unreadable tooltip text: an error-inverted surface that turns light on a dark page while the inverted surface stays dark, and an inverted surface written in a color form other than hex, `rgb()`, `black` or `white`; no shipped theme has either. A tooltip's plain strings and its text and icons colored by the primary, secondary or accent tokens take one text color; the surface does not restyle an inline code chip.

@cixzhang
