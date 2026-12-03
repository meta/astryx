---
'@astryxdesign/core': patch
---

[fix] On Android Chrome 133, a tap on a reorderable List's handle no longer crashes the page. Reorder mode's hint, and the keyboard hint that Toolbar, TabList and SegmentedControl show, now sit off their anchor through the layer's own offset, as every other anchored layer does, instead of an inline margin. They look and move as before.
