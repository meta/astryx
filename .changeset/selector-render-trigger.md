---
'@astryxdesign/core': patch
---

[feat] Selector: `renderTrigger` renders your own control, such as a filter-bar pill, as the selector's only opener, as MultiSelector and ComplexSelector already allow. The control gets the role, popup state and name the built-in trigger has in the same state, opens and anchors the list, and gets focus back when the list closes on a pick, Escape or a press outside it, while it is in the document.

@cixzhang
