---
'@astryxdesign/core': patch
---

[fix] Button: on a touch-only device (a phone or a tablet with no mouse or trackpad), a Button that renders a `<button>` takes no text selection, so a finger held on it, its label included, starts no selection, and the lift activates the Button, on Android as on iOS. On Android a finger's or a pen's long press on the Button also opens no browser menu, and only that press's lift on the Button activates it. A long press that an element around the Button handles, such as a context-menu trigger or a caller's long-press action, stays that element's, and the Button does not run. A mouse's right click keeps the browser menu. A device with a mouse or a trackpad keeps the label's selection. A Button rendered as a link keeps the browser's own long press. Before, on iOS Safari, a hold on a Button's icon, padding or label selected the label and the Button did not run.

@cixzhang
