---
'@astryxdesign/core': patch
---

[fix] TimeInput: on the bottom-sheet surface, Enter, Space, ArrowDown, ArrowUp and Alt+ArrowDown on the focused field open the time wheels, so a keyboard user can set a time. Enter there no longer submits a surrounding form, and the keys open nothing with Ctrl, Meta or Shift, or with Alt on any key but ArrowDown. (#14674)
@imdreamrunner
