---
'@astryxdesign/core': patch
---

[fix] After a tap or a click, two focus rings that showed for it no longer do; keyboard focus still shows them. A disabled `TextInput`, `TextArea`, `NumberInput`, `Tokenizer`, `Typeahead`, `DateInput`, `DateRangeInput`, `DateTimeInput` or `TimeInput` that takes focus from a tap or a click no longer draws its keyboard ring. On Safari, a row that a sheet or dialog focuses when it opens after a tap no longer draws its ring. The public `focusOutlineStyles` is unchanged, so a ring an app draws with it keeps following the browser's `:focus-visible`.

@cixzhang
