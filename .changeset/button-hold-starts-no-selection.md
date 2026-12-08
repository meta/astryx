---
'@astryxdesign/core': patch
---

[fix] Button: on a touch screen, a finger held on a Button, its label included, starts no text selection, so lifting it activates the Button as a tap does. A mouse can still select a Button's label. Before, on iOS Safari, a hold on a Button's icon, padding or label selected the label and the Button did not run.

@cixzhang
