---
'@astryxdesign/core': patch
---

[fix] Tooltip content that uses `Text`, inline `Code`, `Kbd`, or icons colored by the primary, secondary or accent tokens, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the page's colors. All of a tooltip's text, secondary and accent included, takes the tooltip's one text color, the color its plain text already has, in every theme and in light and dark mode. Fills under text, such as a `Code` chip or a `Kbd` key, become a light tint of that color over the surface. Status colors keep the page's values. No theme token is added.

@cixzhang
