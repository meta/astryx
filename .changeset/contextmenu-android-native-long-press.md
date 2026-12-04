---
'@astryxdesign/core': patch
---

[fix] ContextMenu: in a browser that reports Android, a held finger now opens the menu at the browser's own long-press moment (its `contextmenu` event, about 600 ms) instead of at 500 ms, so the menu no longer opens before the platform's own long press would. An Android browser showing a desktop site, which reports a desktop platform, keeps the 500 ms timing, as iOS keeps its own; right-click, Shift+F10 and the Menu key are unchanged.

@cixzhang
