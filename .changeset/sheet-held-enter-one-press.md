---
'@astryxdesign/core': patch
---

[fix] DropdownMenu: in the bottom-sheet presentation, holding Enter on the trigger opens the sheet without activating its first row. Before, the auto-repeat of the held key reached the row that focus had moved to, so its `onClick` ran and the sheet closed.
@wbaha
