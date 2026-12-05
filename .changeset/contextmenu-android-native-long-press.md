---
'@astryxdesign/core': patch
---

[fix] ContextMenu: in a browser that reports Android, a held finger or pen now opens the menu at the browser's own long-press moment (its `contextmenu` event; in Chrome for Android it follows the device's Touch & hold setting), instead of at a fixed 500 ms. An Android browser showing a desktop site, which reports a desktop platform, keeps the 500 ms timing, as iOS keeps its own; right-click, Shift+F10 and the Menu key are unchanged.

@cixzhang
