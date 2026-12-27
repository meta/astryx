---
'@astryxdesign/core': patch
---

[fix] Slider's `onChangeEnd` after a keyboard step (arrow, Page, Home or End) reports the value the owner renders when it answers `onChange` at once, such as a clamped or snapped value, as a pointer drag already does. When the owner updates `value` later, in a transition or after a promise, the step reports the value it emitted, as before; so does a step the owner rejects.

@cixzhang
