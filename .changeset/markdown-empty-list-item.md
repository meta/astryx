---
'@astryxdesign/core': patch
---

[fix] `Markdown`: a list marker alone on its line, such as the second line of `- a`, `-`, `- b`, makes an empty item, as a marker followed by a space already did. The marker joined the text of the item above it before. A marker alone under paragraph text still continues the paragraph.

@FounderByAI
