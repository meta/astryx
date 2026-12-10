---
'@astryxdesign/cli': patch
---

[fix] TypeScript callers can call `parseResponse`, `isError` and `assertResponse` from `@astryxdesign/cli/json`: the types entry now exports them as values, not only as types, and their docs print the typed signatures (`isError` is a type predicate) with examples that compile. (#14735)
@imdreamrunner
