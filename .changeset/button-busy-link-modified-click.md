---
'@astryxdesign/core': patch
---

[fix] A Control- or Command-click on a busy link Button now opens its destination in a new tab, as middle-click and the link menu already do. An ordinary click, Enter and Space stay blocked, and the click still reaches neither `onClick` nor an ancestor handler.

@wbaha
