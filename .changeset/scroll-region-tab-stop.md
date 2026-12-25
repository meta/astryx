---
'@astryxdesign/core': patch
---

[fix] LayoutContent, LayoutPanel and a scrollable StackItem: while one's content overflows it, it is a Tab stop, as ScrollableArea's scroll area is, so Safari users can reach it and scroll it with the arrow keys and Page Down. A region that also holds controls is one more Tab stop before them. A caller's `role` or `tabIndex` keeps its own behavior.

@cixzhang
