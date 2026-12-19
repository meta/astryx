---
'@astryxdesign/core': patch
---

[fix] Focus traps, menus and popovers no longer count a control that a disabled `<fieldset>` disables, or one inside an ancestor that does not display, as a place keyboard focus can go. Tab at a trapped layer's edge now wraps from the control that really is last or first.
