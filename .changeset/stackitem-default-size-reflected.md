---
'@astryxdesign/core': patch
---

[fix] A StackItem with no `size` now carries `data-size="static"`, the size it already lays out at, so a theme's `stack-item` selector for `static` reaches it.

@cixzhang
