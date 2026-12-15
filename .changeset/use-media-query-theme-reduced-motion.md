---
'@astryxdesign/core': patch
---

[internal] `useMediaQuery` reads the theme's reduced-motion signal, so once a theme can set `reducedMotion: 'always'`, a `(prefers-reduced-motion: reduce)` query matches under it, on the server too, and a `no-preference` query does not. No shipped theme sets it yet, so nothing changes for any app today.

@cixzhang
