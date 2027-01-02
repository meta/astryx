---
'@astryxdesign/core': patch
---

[fix] `Markdown`: a list marker alone on its line, such as the second line of `- a`, `-`, `- b`, starts a list item where a marker followed by a space already did, except under paragraph text, which it still continues. The marker joined the text of the item above it before.

@FounderByAI
