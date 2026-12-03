---
'@astryxdesign/core': patch
---

[fix] A touch long press that fires now cancels its finger's lift and arms the shared click guard. In Chromium, no click then reaches what is under the finger. This holds for `useLongPress` callers that spread its touch handlers, `ContextMenu` included: in Chromium, a native link inside its trigger no longer opens when the finger lifts after the menu opens. A tap, another finger's lift, and a long press started by a component's own pointer handling behave as before.

@vjeux
