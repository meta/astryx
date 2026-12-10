---
'@astryxdesign/core': patch
'@astryxdesign/build': patch
'@astryxdesign/cli': patch
---

[fix] On a page whose bundler lowers `light-dark()` for older browsers (as Next.js and Vite do at their default targets) and that declares no `color-scheme`, themed surfaces no longer render transparent in browsers with container style queries (Safari 18, Firefox 151, Chrome 111 and later). Core's stylesheet, prebuilt or built from source, and each theme, whether `<Theme>` mounts it or `astryx theme build` writes it, give such a page light values. A page that declares a scheme on `html` or `body`, through `reset.css` or its own CSS, renders as before, and an unlowered page is unchanged. Nothing declares `color-scheme`. `astryx.css` now sets `--lightningcss-light` and `--lightningcss-dark`, the switches Lightning CSS reads, on such a page. A `--family` build does not carry the fix yet.

@cixzhang
