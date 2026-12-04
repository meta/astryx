---
'@astryxdesign/core': patch
---

[perf] A page that renders `MediaTheme`, `Lightbox`, or another surface that measures its backdrop, without otherwise calling `useTheme`, loads about 9.5 KB gzip less JavaScript. The backdrop measurement now decides when to measure again from the theme and the color mode, so it no longer resolves the theme's full token set. It measures again on the same changes as before.

@cixzhang @JasonOA888
