---
'@astryxdesign/core': patch
---

[fix] Dialog, AlertDialog, Popover, Lightbox, Drawer: a layer that opens before anyone presses a key or a pointer no longer draws the focus ring on its first control, and focus that returns to a trigger before then draws none either. The first key shows the ring where focus is, and Tab shows it on the next control. Tooltips still open on that focus.

@cixzhang
