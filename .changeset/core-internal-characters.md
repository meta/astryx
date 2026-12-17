---
'@astryxdesign/core': patch
---

[chore] Internal: Core's character splitter can return the whole text as one unit on a runtime without `Intl.Segmenter`, and Charts reaches it through an internal entry. `characterCount`, `firstCharacter` and `truncateCharacters` are unchanged, and apps import nothing new.

@marie-lucas
