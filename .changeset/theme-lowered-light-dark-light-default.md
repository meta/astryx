---
'@astryxdesign/core': patch
'@astryxdesign/build': patch
'@astryxdesign/cli': patch
---

[fix] On a page whose bundler lowers `light-dark()` for older browsers (as Next.js and Vite do at their default targets) and that declares no `color-scheme`, themed surfaces such as cards, menus and tooltips no longer render transparent in browsers with container style queries (Safari 18, Firefox 151, Chrome 111 and later), with a theme on `html`. Core's stylesheet, prebuilt or compiled from source, and each theme, whether `<Theme>` mounts it or `astryx theme build` writes it, give such a page light values. A token the app overrides on `:root` takes the theme's value inside `body` on such a page. A page that declares a scheme on `html` or `body`, through `reset.css` or its own CSS, renders as before, and an unlowered page is unchanged. Nothing declares `color-scheme`. New: `generateLoweredSchemeCSS(theme)` in `@astryxdesign/core/theme`, and `astryx.css` sets `--lightningcss-light` and `--lightningcss-dark`, the switches Lightning CSS reads, on such a page. Not covered yet: a `--family` build, a theme on a wrapper seen from a portal outside it, and a page with no theme on `html`.

@cixzhang
