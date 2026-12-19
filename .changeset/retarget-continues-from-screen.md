---
'@astryxdesign/core': patch
---

[fix] A motion retarget made before the frame that commits an earlier retarget on the same element now starts from where the screen shows the element. Before, it started from the earlier retarget's curve, which never reached the screen, so a moving element could step backward for one frame, such as a Switch thumb turned back mid-travel on a busy page.
