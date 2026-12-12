---
'@astryxdesign/cli': patch
---

[fix] The `CodeBlock` tokenizer migration generates calls to a value import of `createCodeLanguage` that is visible at the rewritten blocks, even when the file has a type-only import or a shadowed alias.

@jonxsong
