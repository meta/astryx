---
'@astryxdesign/core': patch
---

[perf] ContextMenu loads its menu, with its rows and their keyboard, pointer and dismissal handling, at the trigger's first intent: a mouse or pen that enters the trigger, a press, focus, or an open request. A page whose context menus never open no longer carries that code, and a Table whose cells have no actions loads none of the menu's rows or press handling. A right-click, long press or Shift+F10 made before the menu arrives opens it once, at the same point, when it does. If the menu fails to load, the next right-click or long press shows the browser's own menu, and the one after it loads the menu again.

@cixzhang
