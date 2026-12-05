---
'@astryxdesign/core': patch
---

[fix] Slider's `onChangeEnd` after a keyboard step (an arrow, Page, Home or End key) now carries the value your component renders after it handles `onChange`, as it already did after a pointer drag. Before, a keyboard step reported the value Slider emitted, even when your `onChange` clamped, snapped or rejected it.

@cixzhang
