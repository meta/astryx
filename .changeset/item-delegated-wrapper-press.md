---
'@astryxdesign/core': patch
---

[fix] An `Item` row that delegates with `interactiveRef` to a `CheckboxInput` or a `Switch` now paints its own press for a finger on that control, as it does for a `Link`; before, the control's wrapper lit instead. A mouse press on a delegated `Button` no longer scales the button, so the row's press is the only one. A press on a disabled delegated control, or on its label, paints nothing, neither the row nor the control, for any pointer.

@cixzhang
