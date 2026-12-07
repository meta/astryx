---
'@astryxdesign/core': patch
---

[chore] TabList registers its resize observation from the strip's ref callback, in place of a layout effect. A TabList whose `role` changes while it is mounted now keeps revealing the selected tab when the strip resizes; before, it stopped.

@cixzhang
