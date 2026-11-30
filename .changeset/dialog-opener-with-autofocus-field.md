---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounts as the dialog opens now returns focus to the control that opened it, when that control is in the dialog's own document. A dialog portalled into an iframe and opened from a control in the page is not covered.

@HelloOjasMutreja
