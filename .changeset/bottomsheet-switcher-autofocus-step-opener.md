---
'@astryxdesign/core': patch
---

[fix] When a `BottomSheetSwitcher` step mounts a field with the `autoFocus` attribute as the flow opens, closing the flow now returns focus to the control that opened it instead of leaving it on the page body.

@cixzhang
