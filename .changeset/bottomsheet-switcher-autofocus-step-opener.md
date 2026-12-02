---
'@astryxdesign/core': patch
---

[fix] BottomSheetSwitcher: a modal flow opened and closed on its own (not stacked with, or closed together with, other sheets), whose step mounts a field with the `autoFocus` attribute as the flow opens, now returns focus on close to the control that opened it instead of leaving it on the page body, when that control is an HTML element in the page's own document, outside any shadow root, that had focus and can still take focus when the flow closes (not disabled, hidden or removed).

@cixzhang
