---
'@astryxdesign/core': patch
---

[docs] `InputClearButton` now has JSDoc with an example, and its `label`, `onClick` and `xstyle` docs say what the button does: the tooltip always shows the localized "Clear", so a label that contains that word, with the same capitalization, keeps the tooltip from also describing the button; Enter and Space call `onClick`; and `xstyle` takes a `stylex.create()` value. Nothing else changes.

@cixzhang
