---
'@astryxdesign/core': patch
---

[fix] On Android Chrome 133, a tap on a reorderable List's handle no longer crashes the page. Reorder mode's hint, and the keyboard hint that Toolbar, TabList and SegmentedControl show, now place themselves below their anchor, lined up with its start, without the layer's fallback positions: that browser crashes when it lays out the hint with them. The hint no longer moves above its anchor or slides along it near a viewport edge.
