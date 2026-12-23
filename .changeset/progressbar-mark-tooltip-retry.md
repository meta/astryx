---
'@astryxdesign/core': patch
---

[fix] ProgressBar: when a mark's tooltip fails to load, the next hover, press or focus on a mark loads it again instead of waiting for a page reload. Until then the mark keeps its name and focus, and it keeps its focus when the tooltip arrives.

@cixzhang
