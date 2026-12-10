---
'@astryxdesign/cli': patch
---

[fix] TypeScript callers can call `parseResponse`, `isError` and `assertResponse` from `@astryxdesign/cli/json`: the types entry now exports them as values, not only as types. (#14735)
@imdreamrunner
