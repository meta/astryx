---
'@astryxdesign/core': patch
---

[fix] MultiSelector: in a narrow field, badges that don't fit fold into +N instead of spilling below the field. A badge that widens later without the field resizing, such as when a web font loads, can stay clipped until the field next resizes or the selection changes.

@cixzhang
