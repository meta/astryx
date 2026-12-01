---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounts as the dialog opens now returns focus to the control that opened it, when that control had focus and is in the dialog's own document. A control that a click or tap left unfocused, and a dialog portalled into an iframe and opened from a control in the page, are not covered.

@HelloOjasMutreja
