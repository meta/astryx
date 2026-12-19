---
'@astryxdesign/core': patch
---

[fix] A spring retarget made in a later task, before an on-time frame (within 34 ms) that commits an earlier retarget of the same property, now starts from where the screen shows the element, unless the call sets its own start time. Before, it started from the earlier retarget's curve, which never reached the screen, so a moving element could step backward for one frame, such as a Switch thumb turned back mid-travel on a busy page.
@cixzhang
