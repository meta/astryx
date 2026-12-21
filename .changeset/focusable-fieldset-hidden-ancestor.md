---
'@astryxdesign/core': patch
---

[fix] Focus traps in Dialog, Drawer, Popover and the other layers that hold focus no longer count a control that a disabled `<fieldset>` disables, or one inside an ancestor that does not display, as a place keyboard focus can go, and a DropdownMenu's header and footer no longer count a fieldset-disabled control. Tab at a trapped layer's edge now wraps from the control that really is last or first.
@cixzhang
