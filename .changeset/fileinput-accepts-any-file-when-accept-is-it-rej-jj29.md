---
'@astryxdesign/core': patch
---

[fix] `FileInput` accepts any file when `accept` is `*/*` or `*`, as the React Native `FileInput` does. It rejected every file before.
@rohanmoholkar
