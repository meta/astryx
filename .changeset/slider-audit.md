---
'@astryxdesign/core': patch
---

[fix] Slider: after a keyboard step, `onChangeEnd` now reports the value the slider renders after your `onChange` response, as a pointer release already did, so a value you clamp or reject is no longer reported. The `onChange`, `onChangeEnd` and `disabledMessage` docs now say when each callback fires and that a disabled thumb stays focusable with or without a reason, and the Chinese docs list `width`.

@cixzhang
