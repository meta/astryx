---
'@astryxdesign/core': patch
---

[chore] Internal: the reorder session in `@astryxdesign/core/internal/reorder` can take the rows it reorders, their places in a longer order that is not all mounted, and a step that fits the drag preview to its row's layout. A Lab collection that mounts only some rows then reports each move and announces each place in its full order. The entry is not part of the public API. List, ListInput and TransferList do not change.

@humbertovirtudes
