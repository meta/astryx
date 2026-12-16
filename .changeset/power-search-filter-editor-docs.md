---
'@astryxdesign/core': patch
---

[fix] `PowerSearchFilterEditor`: when the editor opens with a custom value editor, an iframe that comes first now takes focus, and a control with the native `disabled` attribute and a `tabindex` is now skipped. Built-in value types are unchanged. Its props now have JSDoc, and its docs give the defaults of `saveButtonLabel` (the localized "Apply") and `isReadOnly` (`false`), say that only `edit` mode offers Delete, and not when read-only, that `onSave` receives `null` when Delete removes the filter, that `onCancel` runs when Cancel, or Escape pressed inside the editor, leaves it without saving, and that `timezoneID` defaults to the UTC day for a date-only value and to the viewer's zone for a date and time. The docs also say that PowerSearch's `maxOperatorMenuItems` and a typed opening query do not reach it. Nothing else changes for built-in value types.

@cixzhang
