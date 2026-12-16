---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] `useContextMenu(options)` gives an element you render ContextMenu's menu, without wrapping it: it returns `triggerProps` for the element, the `anchor` that goes inside it, the `menu`, `isOpen`, `open`, `close` and `isSheetUnavailable`. ContextMenu itself is built on it, so the menu opens and behaves the same: on a right click, Shift+F10, the context-menu key or a long press. The menu's content renders in your component's tree and reads your app's contexts. On a ListItem row the list keeps `ul > li`, with no wrapper element, and its dividers. When ContextMenu's menu closes, focus that was inside the trigger goes back there, as before; otherwise focus now goes to the trigger if the trigger takes focus, also inside an open shadow root, and else, as before, to the element that had focus. `astryx template useContextMenuHookUsage` shows inbox rows that each open their own menu.

@vjeux
