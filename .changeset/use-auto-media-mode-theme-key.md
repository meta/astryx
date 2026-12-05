---
'@astryxdesign/core': patch
---

[perf] A page that renders `MediaTheme`, `Lightbox`, or another surface that measures its backdrop, without otherwise calling `useTheme`, loads less JavaScript: about 9.5 KB gzip with no `Theme` provider, and about 2.6 to 3.3 KB under one, which already loads part of the same token code. The backdrop measurement now decides when to measure again from the theme and the color mode, so it no longer resolves the theme's full token set. It measures again on the same changes as before.

@cixzhang @JasonOA888
