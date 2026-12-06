---
'@astryxdesign/core': patch
---

[fix] A Shift-click on a busy-only link-mode `Button` (loading or waiting on its `clickAction`, not `isInterruptible`) now keeps the browser's own Shift-click action for a link (a new window in Chrome, Edge and Firefox), like the new-tab click (Command-click on Apple platforms, Control-click elsewhere). The click still runs no `onClick` or `clickAction` and does not reach ancestor click handlers, and a plain click on the busy-only link stays cancelled.

@cixzhang
