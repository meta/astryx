---
'@astryxdesign/core': patch
---

[fix] The typed time field of `TimeInput` and `DateTimeInput` no longer changes the time on ArrowUp or ArrowDown with Command, Control, Alt or Shift held. Keys such as Command+ArrowUp (move the caret) or Shift+ArrowDown (select text) now reach the text field, as in `NumberInput`, and the saved time stays the same.

@dante01yoon
