---
'@astryxdesign/core': patch
---

[perf] A Toast page loads about 80 B gzip less JavaScript: `MediaTheme` applies its side through an internal surface that measures nothing, and `Toast`, which measures its own card, renders that surface with the side it measured. `MediaTheme` behaves as before.

@cixzhang
