---
'@astryxdesign/core': patch
---

[fix] ContextMenu: in Chromium, opening the menu with Shift+F10 or the Menu key places it at the trigger's bottom-left, as in other browsers. Before, it opened at the middle of the focused element and covered the content there. A right-click and a long press still open the menu at the pointer.

@cixzhang
