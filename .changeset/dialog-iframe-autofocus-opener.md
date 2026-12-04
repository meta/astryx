---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` portalled into a same-origin iframe that sits directly in the page, opened from an HTML control that had focus there, whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounted as the dialog opened, now returns focus to that control. The page's focused element is noted before `autoFocus` moves focus into the frame; a dialog and its opener in one document keep the existing return. A dialog in an iframe nested in another frame, a control that a click or tap left unfocused, and a non-HTML control such as a focusable SVG element are not covered.

@WTFitsmemyself
