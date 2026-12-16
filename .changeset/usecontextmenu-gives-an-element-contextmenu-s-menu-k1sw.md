---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] `useContextMenu(options)` gives an element you render ContextMenu's menu, without wrapping it: it returns `triggerProps` for the element, the `anchor` that goes inside it, the `menu`, `isOpen`, `open` and `close`. ContextMenu itself is built on it, so the menu opens and behaves the same: on a right click, Shift+F10, the context-menu key or a long press. The menu's content renders in your component's tree and reads your app's contexts. On a ListItem row the list keeps `ul > li`, with no wrapper element, and its dividers. A menu inside another menu's trigger, such as a row with its own menu inside a ContextMenu, takes the right click or long press that starts on it; the outer menu does not open too. `astryx template useContextMenuHookUsage` shows inbox rows that each open their own menu.

@vjeux
