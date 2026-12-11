---
'@astryxdesign/core': patch
'@astryxdesign/build': patch
'@astryxdesign/cli': patch
---

[fix] On a page whose bundler lowers `light-dark()` for older browsers (as Next.js and Vite do at their default targets) and that declares no `color-scheme` in a stylesheet the bundler reads, cards, menus, tooltips and the other surfaces whose colours the theme sets no longer render transparent under a theme on `html` or on a wrapper, in browsers with container style queries (Safari 18, Firefox 151, Chrome 111 and later). Core's stylesheet, prebuilt or compiled from source, and each theme, whether `<Theme>` mounts it or `astryx theme build` writes it, give such a page light values, or dark ones when a style attribute on `html` sets `color-scheme: dark` or `only dark` (or `light dark` or `dark light` with a dark reader). Under a theme on `html`, a colour the theme sets that the app overrides on `:root` takes the theme's value inside `body` on such a page. A page that declares a scheme on `html` in a stylesheet the bundler reads, such as `reset.css`, renders as before, as does a page with no theme, and an unlowered page is unchanged. Nothing declares `color-scheme`. New: `generateLoweredSchemeCSS(theme)` in `@astryxdesign/core` and `@astryxdesign/core/theme`, and `astryx.css` sets `--lightningcss-light` and `--lightningcss-dark`, the switches Lightning CSS reads, on such a page. Not covered yet: surfaces whose colours a theme leaves to Core, outside a runtime `<Theme>` wrapper, stay transparent (cards and menus under a theme that sets no Core colour, portals under one that sets only some); a dark scheme set only by `<meta name="color-scheme">` gets light surfaces; a `--family` build; a wrapper theme's surfaces in a portal outside it.

@cixzhang
