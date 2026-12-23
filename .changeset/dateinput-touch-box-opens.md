---
'@astryxdesign/core': patch
---

[fix] DateInput: with the bottom-sheet presentation, a tap anywhere on the closed field opens the sheet, its border and padding included. On an iPhone, taps near the field's corners opened nothing, because only the text and the calendar icon took the tap. The clear button still only clears, and a disabled field still opens nothing.

@cixzhang
