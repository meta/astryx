---
'@astryxdesign/core': patch
---

[feat] Typeahead, Tokenizer and BaseTypeahead take `defaultQuery`, and their `handleRef` gets `setQuery(text)`, so an app can start and change the typed text while the field keeps owning it. `setQuery` reports through `onChangeQuery` and never changes the selection (on Typeahead it does nothing while the Token shows a selected value); it moves focus only in Tokenizer's open sheet, to the search field, when its search removes the focused row: a focused, enabled field searches the text at once, and an unfocused field searches it on its next focus. Called inside `onChange`, it sets the text that stays after the pick. In Tokenizer's bottom sheet, the closed field shows the text after any tokens, in place of the placeholder, and the next open searches it; `handleRef.open()` now opens the sheet, and `close()` still does nothing there.
@mvanhorn
