---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog` portalled into a same-origin iframe that sits directly in the page, whose field with `autoFocus` (or a TextInput with `hasAutoFocus`) mounted as the dialog opened, now returns focus to the HTML element that had focus in the page when the dialog opened: the control gets focus back while it can still take focus, and otherwise its stand-in in the page. The page's focused element is noted before `autoFocus` moves focus into the frame; a dialog and its opener in one document keep the existing return. A dialog in an iframe nested in another frame, an element that a click or tap left unfocused, a control inside a shadow root (focus returns to its host), and a non-HTML element such as a focusable SVG element are not covered.

@WTFitsmemyself
