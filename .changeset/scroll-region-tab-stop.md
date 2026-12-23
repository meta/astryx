---
'@astryxdesign/core': patch
---

[fix] LayoutContent, LayoutPanel and a scrollable StackItem: while one scrolls and its content holds nothing a keyboard can reach, it is a Tab stop itself, so Safari users can reach it and scroll it with the arrow keys and Page Down. A region whose content holds a link, button or field keeps the browser's own Tab order, so it gains no extra Tab stop. A caller's `role` or `tabIndex` keeps its own behavior.

@cixzhang
