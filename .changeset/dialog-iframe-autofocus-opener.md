---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog`, `Drawer`, `BottomSheet` or `BottomSheetSwitcher` flow that renders in a same-origin iframe sitting directly in the page, when the close would strand focus, now returns focus to the element that had focus when it opened, while that element can still take focus, not to the iframe element, also when a field with `autoFocus` (or a TextInput with `hasAutoFocus`) takes focus as it opens, and when it mounts already open. Focus never returns to a control the person left before the layer opened. A layer in an iframe nested in another frame, a control inside a shadow root (focus returns to its host), and, for a `Dialog`, a non-HTML opener such as a focusable SVG element are not covered. A `BottomSheet` with `finalFocusRef`, or one that closes over another open sheet, returns focus as before.

@WTFitsmemyself
