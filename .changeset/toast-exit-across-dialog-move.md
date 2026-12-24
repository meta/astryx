---
'@astryxdesign/core': patch
---

[fix] Toast: a toast dismissed just before a Dialog, modal Drawer or other modal opens or closes now finishes collapsing and unmounts. Before, it stayed as an invisible zero-height row: the notifications landmark stayed, F6 could focus its hidden dismiss button, and it held one of the `maxVisible` places.

@cixzhang
