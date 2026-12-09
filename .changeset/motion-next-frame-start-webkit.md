---
'@astryxdesign/core': patch
---

[fix] Motion: a change that an input event starts, such as a swipe row's close on a tap, starts on the first frame after that event's task in WebKit too. WebKit could date its start at a frame from before the task, so the first frame showed the motion part-way along its curve. (#14593)
@vjeux
