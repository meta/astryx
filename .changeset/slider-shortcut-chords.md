---
'@astryxdesign/core': patch
---

[fix] `Slider` and the Table column resize handle leave shortcut chords to the browser: any key pressed with Command, Alt or Control, such as Command or Alt with ArrowLeft or ArrowRight (history navigation) or Control with Home or End, no longer steps the value or resizes the column and is not cancelled, so browser and app shortcuts still work while a thumb or handle has focus. Plain keys and Shift with an arrow act as before.

@r1shabhsharma05
