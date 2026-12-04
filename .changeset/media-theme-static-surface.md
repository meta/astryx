---
'@astryxdesign/core': patch
---

[perf] `MediaTheme` applies its side through an internal surface that measures nothing, and `Toast` renders that surface with the side it resolves for its card, so a Toast page loads about 80 B gzip less JavaScript than with `MediaTheme`. `MediaTheme` behaves as before.

@cixzhang
