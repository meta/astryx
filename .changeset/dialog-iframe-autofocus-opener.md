---
'@astryxdesign/core': patch
---

[fix] Closing a `Dialog`, `Drawer`, `BottomSheet` or `BottomSheetSwitcher` flow that renders in a same-origin iframe sitting directly in the page, when the close would strand focus, now returns focus to the element that had focus when it opened, while that element can still take focus, not to the iframe element, also when a field with `autoFocus` (or a TextInput with `hasAutoFocus`) takes focus as it opens, and when it mounts already open. Focus never returns to a control the person left before the layer opened. A `Drawer`, `BottomSheet` or `BottomSheetSwitcher` flow in an iframe nested in another frame, or in a Document Picture-in-Picture window, opened from a control in its own document, also returns focus to that control now. A layer in a nested frame opened from a document other than its own, and a control inside a shadow root (focus returns to its host), are not covered; for a `Dialog`, a non-HTML opener keeps the fallback it has on main. A `BottomSheet` with `finalFocusRef`, or one that closes over another open sheet, returns focus as before.

@WTFitsmemyself
