---
'@astryxdesign/core': patch
---

[fix] A `Selector` or `MultiSelector` bottom sheet that opens while its frame still loads scrolls its opening option into view when the list appears. Before, a `Selector` without search opened that list at its top, so a selected option below the rows the sheet shows stayed out of view.

@vjeux
