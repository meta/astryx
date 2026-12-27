---
'@astryxdesign/core': patch
---

[fix] Slider's `onChangeEnd` after a keyboard step (arrow, Page, Home or End) reports the value the owner renders when its answer to `onChange` changes the shown value, such as a clamp or snap to a new value, and keeps the Slider mounted and visible, as a pointer drag already does; a Slider the owner unmounts or remounts in `onChange` reports nothing for that step. When the shown value stays the same right after `onChange` (the owner rejects the step, clamps or snaps it back to the value it shows, or updates `value` later in a transition or after a promise), the step reports the value it emitted, as before.

@cixzhang
