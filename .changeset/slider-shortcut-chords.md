---
'@astryxdesign/core': patch
---

[fix] `Slider` and the Table column resize handle leave shortcut chords to the browser: Command or Alt with an arrow (history navigation) and Control with Home, End, PageUp or PageDown no longer step the value or resize the column and are not cancelled, so browser and app shortcuts still work while a thumb or handle has focus. Plain keys and Shift with an arrow act as before.

@r1shabhsharma05
