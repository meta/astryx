---
'@astryxdesign/core': patch
---

[docs] `PowerSearchFilterEditor`'s props now have JSDoc, and its docs give the defaults of `saveButtonLabel` (the localized "Apply") and `isReadOnly` (`false`), say that only `edit` mode offers Delete, that `onSave` receives `null` when Delete removes the filter, and that `onCancel` runs on Cancel or Escape. The editor's value control still takes focus when the editor opens. Nothing else changes.

@cixzhang
