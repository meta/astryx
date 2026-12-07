---
'@astryxdesign/core': patch
---

[fix] A tap on a container around an open Selector or MultiSelector list that takes focus but is no Tab stop, such as a dialog's content box, returns focus to the field also when the browser moves focus to the container after the list has closed, as it can on a busy device. When the Selector and that container sit inside the same closed shadow root, or in a frame, such a tap leaves focus on the container, as before.

@cixzhang
