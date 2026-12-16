---
'@astryxdesign/core': patch
---

[fix] Button: on a device whose every pointer is coarse, such as a phone, a Button that renders a `<button>` takes no text selection, so a finger held on it, its label included, starts no selection. On Android a finger's or a pen's long press on the Button opens no browser menu, and the press's own still lift activates the Button once. The lift activates nothing when an element around the Button handles the long press's menu, such as a context-menu trigger, when a long press around the Button acts, or when another finger touches the screen during the hold. A mouse's right click keeps the browser menu. Where a mouse, a trackpad or a pen exists, a Button's label selects as before. A Button rendered as a link keeps the browser's own long press. Before, on iOS Safari, a hold on a Button's icon, padding or label selected the label and the Button did not run.

@cixzhang
