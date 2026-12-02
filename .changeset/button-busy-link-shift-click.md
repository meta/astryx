---
'@astryxdesign/core': patch
---

[fix] A Shift-click on a busy link-mode `Button` now opens the link in a new window, as the browser does for any link, like the new-tab click (Command-click on Apple platforms, Control-click elsewhere). The click still runs no `onClick` or `clickAction` and does not reach ancestor click handlers, and a plain click on the busy link stays cancelled.
