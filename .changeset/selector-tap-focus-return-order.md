---
'@astryxdesign/core': patch
---

[fix] A tap on a focusable container around an open Selector or MultiSelector list, such as a dialog's content box, returns focus to the field also when the browser moves focus to the container after the list has closed, as it can on a busy device. A Selector inside a closed shadow root, or in another document such as a frame, keeps its earlier behavior: such a tap leaves focus on the container.

@cixzhang
