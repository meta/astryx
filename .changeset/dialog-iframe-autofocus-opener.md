---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` portalled into another document (a same-origin iframe) and opened from a control in the page, whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounted as the dialog opened, now returns focus to the page instead of leaving it nowhere: the frame element is what the page holds as its active element once focus is inside, so that is what closing focuses. A dialog and its opener in one document are unchanged.

@WTFitsmemyself
