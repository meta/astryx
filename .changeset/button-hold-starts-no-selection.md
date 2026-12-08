---
'@astryxdesign/core': patch
---

[fix] Button: a finger or a pen held on a Button, its label included, starts no text selection, so lifting it activates the Button as a tap does. The text is not selectable only while that press lasts: a mouse, the keyboard and Select All still select a Button's label. Before, on iOS Safari, a hold on a Button's icon, padding or label selected the label and the Button did not run.

@cixzhang
