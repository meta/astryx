---
'@astryxdesign/core': patch
---

[fix] A tap on a focusable container around an open Selector or MultiSelector list, such as a dialog's content box, returns focus to the field also when the browser moves focus to the container after the list has closed, as it can on a busy device.

@cixzhang
