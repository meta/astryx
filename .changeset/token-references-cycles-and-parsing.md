---
'@astryxdesign/core': patch
---

[fix] `resolveTokenReferences` and `findMatchingParen` avoid duplicating cyclic prefixes or poisoning the cache, ignore `Object.prototype` keys, respect quoted strings and escaped quotes, and match only standalone case-insensitive `var(` calls

@KRISHNA-MANOHAR123
