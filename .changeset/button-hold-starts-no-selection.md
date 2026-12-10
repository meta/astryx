---
'@astryxdesign/core': patch
---

[fix] Button: under a coarse primary pointer, such as a phone's touch screen, a Button that renders a `<button>` takes no text selection, so a finger held on it, its label included, starts no selection, and lifting it activates the Button as a tap does, on Android as on iOS. On Android the long press also opens no browser menu. Inside a context-menu target the long press opens that menu instead. Under a fine pointer, such as a mouse, a Button's label selects as before. A Button rendered as a link keeps the browser's own long press. Before, on iOS Safari, a hold on a Button's icon, padding or label selected the label and the Button did not run.

@cixzhang
