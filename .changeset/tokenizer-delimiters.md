---
'@astryxdesign/core': patch
---

[feat] Tokenizer: a new `delimiters` prop, strings or a RegExp, splits typed and pasted text into tokens in a field with `hasCreate`, in the inline presentation; the bottom sheet that phones get by default does not split yet. Typing a delimiter creates a token from the text before it, and a pasted list becomes one token per value. Typed text splits on a one-character delimiter; a longer one, or a RegExp that needs more than one character, splits only pasted text; line breaks split only when `delimiters` lists them, and otherwise become spaces, as the input makes them. Values are trimmed, and empty values and values that equal a token ignoring case are skipped. Tokens past `maxEntries` are dropped, and the text after the last delimiter stays in the input. The new tokens arrive in one `onChange` with `type: 'create'` and `items`. Without `delimiters` nothing changes.
@AKnassa
