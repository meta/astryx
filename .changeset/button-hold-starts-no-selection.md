---
'@astryxdesign/core': patch
---

[fix] Button: a finger or a pen held on an enabled Button, its label included, starts no text selection while it is down, and lifting it activates the Button as a tap does, on Android as on iOS. A mouse, the keyboard and Select All select a Button's label as before. A Button rendered as a link, and a disabled or busy Button, keep the browser's own long press. Before, on iOS Safari, a hold on a Button's icon, padding or label selected the label and the Button did not run.

@cixzhang
