---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` whose content has a field with `autoFocus` (or `hasAutoFocus`) now returns focus to the control that opened it. The field took focus while the dialog committed, so the dialog recorded the field as its opener and focus fell to the page on close.

@HelloOjasMutreja
