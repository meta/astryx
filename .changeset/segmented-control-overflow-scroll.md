---
'@astryxdesign/core': patch
---

[feat] SegmentedControl takes `overflow="scroll"`: when its segments are wider than the container, every label stays whole and the segments scroll sideways, with no scrollbar; the selected surface slides between segments as usual. The selected segment scrolls into view on opening and when a click, a tap or keyboard focus selects a segment. The default, `overflow="truncate"`, keeps today's behavior: segments shrink and their labels truncate.

@cixzhang
