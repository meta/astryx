---
'@astryxdesign/core': patch
---

[fix] BottomSheet: a standalone modal sheet (not a `BottomSheetSwitcher` step) opened and closed on its own (not stacked, replaced, or closed with other sheets), with no `finalFocusRef`, whose field with `autoFocus` (or TextInput `hasAutoFocus`) mounts as the sheet opens, now returns focus on close to the control that opened it, when that control is an HTML element in the page's own document, outside any shadow root, that had focus and can still take focus at close, with the sheet rendered in that same document, outside any shadow root.

@cixzhang
