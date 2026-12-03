---
'@astryxdesign/core': patch
---

[feat] `createReorderable` objects have an `attach(container, {items})` method that reorders plain elements you render, without a collection component. `items()` returns each item's `key`, `element` and `handle` in order. As of the latest `items()` read, the handle of each item with a key that `isReorderable` accepts, unless it is disabled, marked `aria-disabled` or in another shadow tree, becomes a reorder mode toggle named for its item: Space or Enter turns the mode on, Up and Down move the item, Escape ends it, and screen readers hear each move. A move you do not apply by the end of the task is refused and announced. `start(key)` reaches attached items whose handle is wired, and `detach()` removes everything `attach` added, except a dialog live region that another component's message is in or waiting for. A container inside a shadow root is not supported yet. Attached items move up and down; dragging an attached handle with a pointer or a finger comes in a later release.

@cixzhang
