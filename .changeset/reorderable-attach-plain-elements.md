---
'@astryxdesign/core': patch
---

[feat] `createReorderable` objects have an `attach(container, {items})` method that reorders plain elements you render, without a collection component. `items()` returns each item's `key`, `element` and `handle` in order. As of the latest `items()` read, while the container is not inside a shadow root, the handle of each item with a key that `isReorderable` accepts, unless it is disabled, marked `aria-disabled`, a field that takes typing (a text input, a text area, or editable content), or outside its item or the container, becomes a reorder mode toggle named for its item: Space or Enter turns the mode on, Up and Down move the item, Escape ends it, and screen readers hear each move. The document body is not supported as a container. A move you do not apply by the end of the task is refused and announced. `start(key)` reaches attached items whose handle is wired, and `detach()` removes everything `attach` added, except the page's shared live regions, which other components announce through too, and a dialog live region that another component's message is in or waiting for. Attached items move up and down; dragging an attached handle with a pointer or a finger comes in a later release.

@cixzhang
