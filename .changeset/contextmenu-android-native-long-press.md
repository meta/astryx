---
'@astryxdesign/core': patch
---

[fix] ContextMenu: on Android, a held finger now opens the menu at the browser's own long-press moment (its `contextmenu` event, about 600 ms) instead of at 500 ms, so the menu no longer opens before the platform's own long press would. iOS keeps its timing, and right-click, Shift+F10 and the Menu key are unchanged.

@cixzhang
