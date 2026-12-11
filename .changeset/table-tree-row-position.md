---
'@astryxdesign/core': patch
---

[feat] `TableTreeRowMeta` takes optional `posInSet` and `setSize`: a tree row's 1-based position in, and the size of, its sibling group. `useTableTreeState` now supplies both, counted after `sortSiblings`, so a tree grid can tell assistive technology where each row sits. Nothing renders them yet, and row meta without them still works.

@cixzhang
