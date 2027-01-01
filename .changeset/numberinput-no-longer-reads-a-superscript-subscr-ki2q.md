---
'@astryxdesign/core': patch
---

[fix] `NumberInput` no longer reads a superscript, subscript, or circled digit as one more digit: `10²` saved 102 before, and the field now shows the entry as invalid.
@rohanmoholkar
