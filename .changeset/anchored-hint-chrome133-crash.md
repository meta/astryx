---
'@astryxdesign/core': patch
---

[fix] On Android Chrome 133, a tap on a reorderable List's handle no longer crashes the page. Reorder mode's hint, and the keyboard hint that `useKeyboardHint` shows (in Toolbar, TabList, SegmentedControl and any app that calls it), now place themselves below their anchor without the layer's fallback positions: that browser crashes when it lays out the hint with them. A hint lines up with its anchor's start where it has the room; near the viewport's end edge it shifts to stay in view instead of lining up with its anchor's end, and near the bottom it no longer moves above its anchor.

@cixzhang
