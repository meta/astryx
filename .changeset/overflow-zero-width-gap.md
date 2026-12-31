---
'@astryxdesign/core': patch
---

[fix] A multi-row `OverflowList` now counts the gap after a zero-width item when it packs rows, so an item that only fitted by ignoring that gap folds into the overflow indicator instead of wrapping past the last row.

@r1shabhsharma05
