---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[fix] On a page whose bundler lowers `light-dark()` for older browsers (as Next.js and Vite do at their default targets) and that declares no `color-scheme`, themed surfaces no longer render transparent. Core's stylesheet and each theme that `astryx theme build` writes give such a page light values. A page that declares a scheme, through `reset.css` or its own CSS, keeps it, and an unlowered page is unchanged. Nothing declares `color-scheme`. A `--family` build does not carry the fix yet.

@cixzhang
