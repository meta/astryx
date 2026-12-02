---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` portalled into a same-origin iframe and opened from a control in the page, whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounted as the dialog opened, now returns focus to that control. The page's focused element is noted before `autoFocus` moves focus into the frame; a dialog and its opener in one document keep the existing return.

@WTFitsmemyself
