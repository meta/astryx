---
'@astryxdesign/core': patch
---

[chore] Internal: `BaseTypeahead`, `Typeahead`, and `Tokenizer` can mount holding an opening query that another Core component passes them through a package-internal context, so PowerSearch can open a value editor on text the person typed (`component:BaseTypeahead` FR18, `component:Typeahead` FR14, `component:Tokenizer` FR31). The input holds the text with the caret at its end and searches it at its first open, once it has focus and when the text meets the threshold; a Tokenizer's sheet starts its first open after mount searching it. No prop, handle method, export, or rendered output changes for callers.

@imdreamrunner
