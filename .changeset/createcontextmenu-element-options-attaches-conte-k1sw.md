---
'@astryxdesign/core': patch
---

[feat] `createContextMenu(element, options)` attaches ContextMenu's menu to any element, without wrapping it, and `useContextMenu(options)` does the same from a component: it returns a `ref` for the element, with `open` and `close`. On a ListItem row the list keeps `ul > li`, with no wrapper element, and its dividers. The menu opens on a right click, Shift+F10 or the context-menu key, and on a long press in the document or an open shadow root. `destroy` closes the menu and removes every listener, observer, container and attribute it added, so the element is as it was before the attach. The page-wide listeners Core and React share across components stay. Nested in each other, a ContextMenu and an attached menu answer a right click, Shift+F10 or a long press once: the innermost menu opens.

@vjeux
