---
'@astryxdesign/core': patch
---

[chore] The gesture host's contact tracking moves to an internal module of its own: which contact each finger and pointer is, the one channel that samples each finger, and the listeners on the element a finger landed on. The host holds one tracker, and code that follows touches without the gesture host can use one too. No public API or behavior change. On a page that loads the gesture host, such as a Toast, Slider, Lightbox or DateInput page, first-load JavaScript grows by under 0.4 KB gzip with esbuild and under 0.3 KB with Rolldown; other pages change by 1 B or less.

@vjeux
