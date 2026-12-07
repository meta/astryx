---
'@astryxdesign/core': patch
---

[fix] For a Selector or MultiSelector rendered in its own page's document, a tap on a container around its open list that takes focus but is no Tab stop, such as a dialog's content box, returns focus to the field also when the browser moves focus to the container after the list has closed, as it can on a busy device. When that container is the host of a closed shadow root that holds the Selector, or sits inside that root, such a tap leaves focus on the container, as before.

@cixzhang
