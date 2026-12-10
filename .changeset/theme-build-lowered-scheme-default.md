---
'@astryxdesign/cli': patch
---

[fix] A built theme stylesheet keeps its colors on a page that declares no color scheme when the app's bundler lowers `light-dark()` for older browsers, as Next.js and Vite do through lightningcss. The bundler writes each value as a switch between two variables and defines them only where the CSS declares `color-scheme`, so a page that loads the theme without `reset.css`, and sets no scheme of its own, got no definition: token colors were invalid, and menus, tooltips and other surfaces painted transparent. A theme with `light-dark()` values now defines the light switches once on the page root, in a sublayer of `reset`. That is the value a native `light-dark()` takes on such a page. The theme still sets no `color-scheme`, and every scheme that `reset.css`, the page or a mode pin declares wins over it.

@ejhammond
