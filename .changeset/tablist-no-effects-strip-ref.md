---
'@astryxdesign/core': patch
---

[chore] TabList registers its resize observation from the strip's ref callback, in place of a layout effect. A mounted TabList whose `role` changes to or from `"tablist"` now keeps revealing the selected tab when the strip resizes; before, it stopped.

@cixzhang
