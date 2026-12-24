---
'@astryxdesign/core': patch
---

[fix] Typeahead and Tokenizer: when React renders the whole document, as in a Next.js App Router app, one click on a field that is still focused reopens its list after Escape; it took a second click before. A click elsewhere on the page no longer opens a list that a missed click left waiting. A list that opens during a press on the field now opens when the press is released, and a cancelled press opens nothing.

@ashsajal1
