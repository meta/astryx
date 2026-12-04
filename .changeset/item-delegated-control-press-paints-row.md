---
'@astryxdesign/core': patch
---

[fix] An `Item` row that delegates with `interactiveRef` to a control that is itself a pressable surface, such as a `Link`, now takes that control's press: a finger or pen press paints the row instead of the control, and the control's own mouse press overlay turns off, so a mouse press shows the row's press once. A disabled row, or a disabled control, keeps the press as before.

@cixzhang
