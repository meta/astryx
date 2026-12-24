---
'@astryxdesign/core': patch
---

[fix] On a phone or tablet, a tap that lands on a control stays that control's, even when the control moves before the tap ends. Since 0.7.34, a tap on Done in a List's reorder hint, made while the hint still followed its moved row, could turn on reorder mode for the row under the hint instead of ending it.

@cixzhang
