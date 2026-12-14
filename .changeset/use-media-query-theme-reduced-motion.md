---
'@astryxdesign/core': patch
---

[fix] Under a theme with `reducedMotion: 'always'`, and every theme nested in one, `useMediaQuery('(prefers-reduced-motion: reduce)')` now matches with the person's Reduce Motion setting off, on the server too, and a `no-preference` query does not. Any other feature in a combined query still decides. App code that gates its own animation on the hook now stops moving under such a theme, as Core's components do.

@cixzhang
