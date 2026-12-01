---
'@astryxdesign/core': patch
---

[fix] Closing a modal `BottomSheet` opened on its own (not as a `BottomSheetSwitcher` step) whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounts as the sheet opens now returns focus to the control that opened it, when that control is an HTML element that had focus. A control that a click or tap left unfocused is not covered.

@cixzhang
