---
'@astryxdesign/core': patch
---

[fix] A `Dialog`, `Drawer`, `BottomSheet` or `BottomSheetSwitcher` flow in a same-origin iframe sitting directly in the page, whose field with `autoFocus` (or a TextInput with `hasAutoFocus`) takes focus as it opens, also when it mounts already open, now returns focus when its close would strand focus to the element that had focus when it opened, while that element can still take focus, not to the iframe element. A `BottomSheet` or `BottomSheetSwitcher` flow opened from a control in its own frame, a nested frame or a Document Picture-in-Picture window now returns focus to that control; a `Drawer` opened that way does too when its field takes focus as it opens. A `BottomSheetSwitcher` flow without its scrim, in the page's own document, whose step's field takes focus as it opens, now returns focus to its opener too, where focus fell to the page body before. Focus never returns to a control the person left before the layer opened. A layer in a nested frame opened from a document other than its own is not covered, and a control inside a shadow root returns focus to its host when the host can take focus; for a `Dialog`, a non-HTML opener keeps the fallback it has on main. A `BottomSheet` with `finalFocusRef`, or one that closes over another open sheet, returns focus as before.

@WTFitsmemyself
