---
'@astryxdesign/core': patch
---

[fix] A focused field in a Tall BottomSheet lands above the on-screen keyboard in Firefox for Android when the browser's own pan to the field stops the sheet's smooth reveal short. A smooth reveal that makes no progress for 200 ms after that pan now lands at once at its own destination, and the pan goes back.

@vjeux
