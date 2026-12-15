---
'@astryxdesign/core': patch
---

[fix] `PowerSearchFilterEditor`: when the editor opens, a custom value editor's first focus now follows Core's shared focusable selector. A custom value editor that starts with an iframe now focuses the frame, and one that starts with a disabled button that carries a `tabindex` now focuses the next control. Built-in value types are unchanged. Its props now have JSDoc, and its docs give the defaults of `saveButtonLabel` (the localized "Apply") and `isReadOnly` (`false`), say that only `edit` mode offers Delete, and not when read-only, that `onSave` receives `null` when Delete removes the filter, that `onCancel` runs when Cancel, or Escape pressed inside the editor, leaves it without saving, and that `timezoneID` defaults to the UTC day for a date-only value and to the viewer's zone for a date and time. The docs also say that PowerSearch's `maxOperatorMenuItems` and a typed opening query do not reach it. The editor's opening focus now uses Core's shared focusable selector, so in a custom value editor a link, an editable region, a media control or a summary that comes first takes it. Nothing else changes for built-in value types.

@cixzhang
