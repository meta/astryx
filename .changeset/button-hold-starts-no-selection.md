---
'@astryxdesign/core': patch
---

[fix] Button: under a coarse primary pointer, such as a phone's touch screen, a Button that renders a `<button>` takes no text selection from any pointer, so a finger held on it, its label included, starts no selection, and the lift activates the Button, on Android as on iOS. On Android a finger's or a pen's long press on the Button also opens no browser menu. Inside a context-menu trigger the long press opens that menu instead, and the lift activates nothing. A mouse's right click keeps the browser menu. Under a fine primary pointer a Button's label selects as before. A Button rendered as a link keeps the browser's own long press. Before, on iOS Safari, a hold on a Button's icon, padding or label selected the label and the Button did not run.

@cixzhang
