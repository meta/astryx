---
'@astryxdesign/core': patch
---

[fix] Button: on a device whose every pointer is coarse, such as a phone, a Button that renders a `<button>` takes no text selection, so a finger held on its label no longer selects it. Where a mouse, a trackpad or a pen exists, the label selects as before, and a Button rendered as a link keeps its selection. Text beside a Button still selects.

@cixzhang
