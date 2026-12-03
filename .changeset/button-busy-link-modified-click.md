---
'@astryxdesign/core': patch
---

[fix] The new-tab click (Command on Apple platforms, Control elsewhere) on a busy link Button now opens its destination in a new tab, as middle-click and the link menu already do. An ordinary click, Enter and Space stay blocked, and the click still reaches neither `onClick` nor an ancestor handler.

@wbaha
