---
'@astryxdesign/core': patch
---

[fix] An `Item` row that delegates to a control with `interactiveRef` now paints a press on that control once, on the row. Before, when the control was itself a pressable surface such as a `Link`, a mouse press painted the row and a second band over the control, and a finger press painted only the control. A disabled row leaves the control its own press.

@cixzhang
