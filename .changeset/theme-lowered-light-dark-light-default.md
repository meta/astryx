---
'@astryxdesign/core': patch
'@astryxdesign/build': patch
'@astryxdesign/cli': patch
---

[fix] On a page whose bundler lowers `light-dark()` for older browsers (as Next.js and Vite do at their default targets) and that declares no `color-scheme` in a stylesheet the bundler reads, cards, menus, tooltips and the theme's other surfaces no longer render transparent under a theme that sets its colours, in browsers with container style queries (Safari 18, Firefox 151, Chrome 111 and later). Core's stylesheet, prebuilt or compiled from source, and each theme, whether `<Theme>` mounts it or `astryx theme build` writes it, give such a page light values, or dark ones when a style attribute on `html` sets a dark `color-scheme`. A token the app overrides on `:root` takes the theme's value inside `body` on such a page. A page that declares a scheme on `html` or `body` in a stylesheet the bundler reads, such as `reset.css`, renders as before, and an unlowered page is unchanged. Nothing declares `color-scheme`. New: `generateLoweredSchemeCSS(theme)` in `@astryxdesign/core` and `@astryxdesign/core/theme`, and `astryx.css` sets `--lightningcss-light` and `--lightningcss-dark`, the switches Lightning CSS reads, on such a page. Not covered yet: a theme that sets no Core colour keeps transparent cards and menus; a dark scheme set only by `<meta name="color-scheme">` gets light surfaces; a `--family` build; a wrapper theme's surfaces in a portal outside it; and Core's defaults on a page with no theme on `html`.

@cixzhang
