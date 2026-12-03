---
'@astryxdesign/core': patch
---

[fix] Outside iOS, a fully expanded Tall BottomSheet places a focused field of its own document above the on-screen keyboard in the frame the keyboard is reported, with no smooth scroll. As before, the sheet does not reveal a field inside a shadow root or a frame. In Firefox for Android, the browser's own pan to the field could stop the sheet's smooth reveal and leave the field under the keyboard. On iOS the field still rises on the browser's smooth scroll beside the keyboard's slide, unless Reduce Motion is on.

@vjeux
