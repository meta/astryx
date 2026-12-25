---
'@astryxdesign/core': patch
---

[feat] Typeahead, Tokenizer and BaseTypeahead take `defaultQuery`, and their `handleRef` gets `setQuery(text)`, so an app can start and change the typed text while the field keeps owning it. `setQuery` reports through `onChangeQuery` and never changes the selection or moves focus: a focused field searches the text at once, and an unfocused field searches it on its next focus. Called inside `onChange`, it sets the text that stays after the pick. In Tokenizer's bottom sheet, the text shows in the sheet's search field, and `handleRef.open()` now opens the sheet; `close()` still does nothing there.
@mvanhorn
