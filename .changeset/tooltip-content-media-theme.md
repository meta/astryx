---
'@astryxdesign/core': patch
---

[fix] Tooltip content that uses `Text`, inline `Code`, `Kbd`, or icons colored by the primary, secondary or accent tokens, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the page's colors, in every shipped theme and with no theme. The content takes the theme's colors for that surface, as Toast's card does, in light and dark mode. A theme whose root rules repaint the `tooltip` target in hex, `rgb()`, `hsl()`, `black` or `white` gets content that reads on that paint. In a custom theme, tooltip text still does not read on a light surface written as a named color other than black and white, `oklch()`, `color-mix()`, a gradient or a translucent color, on a `tooltip` repaint inside an adaptation rule, or where the error-inverted surface turns light on a dark page while the inverted surface stays dark; no shipped theme has these. Theme color parsing now reads `hsl()` and `hsla()` with any angle unit, so a theme written in `hsl()` also gets its derived status content roles (`--color-on-<status>` and `--color-on-<status>-muted`), and a Toast whose theme writes its card in `hsl()` picks its first-paint side by its colors. A tooltip's plain strings and its text and icons colored by the primary, secondary or accent tokens take one text color; the surface does not restyle an inline code chip.

@cixzhang
