---
'@astryxdesign/core': patch
---

[docs] `PowerSearchFilterEditor`'s props now have JSDoc, and its docs give the defaults of `saveButtonLabel` (the localized "Apply") and `isReadOnly` (`false`), say that only `edit` mode offers Delete, and not when read-only, that `onSave` receives `null` when Delete removes the filter, and that `onCancel` runs on Cancel or Escape. The docs also say that PowerSearch's `maxOperatorMenuItems` and a typed opening query do not reach it. Nothing else changes.

@cixzhang
