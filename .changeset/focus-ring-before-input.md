---
'@astryxdesign/core': patch
---

[fix] Focus that Astryx moves before anyone presses a key or a pointer no longer draws the focus ring: the first control of a Dialog, AlertDialog, Popover, Lightbox, Drawer or DropdownMenu that opens then, and a trigger that focus returns to then, MobileNav's, DropdownMenu's and a ghost or secondary Selector's included. The first key without Meta, Alt or Control shows the ring where focus is, and Tab shows it on the next control. Tooltips still open on that focus.

@cixzhang
