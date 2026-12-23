---
'@astryxdesign/core': patch
---

[perf] ContextMenu loads its menu, with its rows and their keyboard, pointer and dismissal handling, at the trigger's first intent: a mouse or pen that enters the trigger, a press, focus, or an open request. A page no longer loads that code with its first load; it loads when a mouse or pen enters a trigger, or when someone presses or focuses one. A Table whose cells have no actions loads none of the menu's rows or press handling. A right-click, long press or Shift+F10 made before the menu arrives opens it once, at the same point, when it does; when several triggers ask first, only the latest one's menu opens. If the menu fails to load, including a load that a hover, focus or press started, each right-click or long press on any ContextMenu of the page shows the browser's own menu and asks for the menu again; once a load succeeds, the next one opens it.

@cixzhang
