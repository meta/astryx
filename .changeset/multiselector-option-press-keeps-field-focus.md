---
'@astryxdesign/core': patch
---

[fix] MultiSelector: a mouse press on an option, on Select all or on the create row keeps focus in the field, the trigger or the search input. Arrow keys then still move the highlight, and typing still filters, as after a keyboard pick. A press on a row action's control still moves focus to that control, and a bottom sheet or a caller's own trigger is unchanged.

@cixzhang
