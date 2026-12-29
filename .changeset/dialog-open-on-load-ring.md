---
'@astryxdesign/core': patch
---

[fix] Dialog, AlertDialog: a dialog that the page opens before anyone presses a key or a pointer no longer draws the focus ring on its first control. The first key shows the ring where focus is, and Tab shows it on the next control. A dialog opened with the keyboard still shows the ring at once.

@cixzhang
