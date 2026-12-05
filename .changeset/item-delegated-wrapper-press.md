---
'@astryxdesign/core': patch
---

[fix] An `Item` row that delegates with `interactiveRef` to a `CheckboxInput` or a `Switch` now paints its own press for a finger on that control, as it does for a `Link`; before, the control's wrapper lit instead. A mouse press on a delegated `Button` no longer scales the button, so the row's press is the only one. A row whose delegated `CheckboxInput` or `Switch` is disabled invokes nothing, so a pointer press on the row, the control, or its label paints nothing. A mouse press on a delegated `CheckboxInput`'s or `Switch`'s box still paints the box, as before.

@cixzhang
