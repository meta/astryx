---
'@astryxdesign/core': patch
---

[fix] TextArea: the character counter no longer paints over the last visible line of a value longer than `rows`. The counter is now a row under the textarea instead of an overlay, so the scroll area ends where the counter begins, at any root font size. The field's height is unchanged at the default size in the default theme, and the native resize grip now sits above the counter row. The mobile keyboard keeps the counter row clear as well as the textarea.

@HelloOjasMutreja
