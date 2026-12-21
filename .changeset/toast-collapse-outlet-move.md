---
'@astryxdesign/core': patch
---

[fix] Toast: a toast dismissed just before a Dialog, modal Drawer or sheet opens over it or closes under it now leaves when its collapse ends. Before, it stayed as an invisible row that F6 focused, so a keyboard user landed on a hidden dismiss button, and the empty notifications landmark stayed.

@cixzhang
