---
'@astryxdesign/core': patch
---

[perf] A `Selector` option with only a string label renders its row without the per-row hooks of `Item`, so a long option list opens faster. The row keeps the same DOM, theme targets and styles.

@vjeux
