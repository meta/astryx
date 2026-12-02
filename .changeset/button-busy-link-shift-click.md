---
'@astryxdesign/core': patch
---

[fix] A Shift-click on a busy link-mode `Button` now keeps the browser's own Shift-click action for a link (a new window in Chrome, Edge and Firefox), like the new-tab click (Command-click on Apple platforms, Control-click elsewhere). The click still runs no `onClick` or `clickAction` and does not reach ancestor click handlers, and a plain click on the busy link stays cancelled.

@cixzhang
