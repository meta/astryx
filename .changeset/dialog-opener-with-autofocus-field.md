---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounts as the dialog opens now returns focus to the control that opened it, when that control is an HTML element that had focus and is in the dialog's own document. A control that a click or tap left unfocused, a non-HTML control such as a focusable SVG element, and a dialog portalled into an iframe and opened from a control in the page, are not covered.

@HelloOjasMutreja
