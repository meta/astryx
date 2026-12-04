---
'@astryxdesign/core': patch
---

[fix] MultiSelector: a mouse press on an option, on Select all or on the create row keeps focus in the field: the search input whenever there is one, otherwise the trigger. Arrow keys then still move the highlight, and typing still filters, as after a keyboard pick. Without search, a list that owns the keyboard (in a bottom sheet, or under a caller's own trigger) takes the press's focus as before, and a press on a row action's control still moves focus to that control.

@cixzhang
