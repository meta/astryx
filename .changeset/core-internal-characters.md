---
'@astryxdesign/core': patch
---

[chore] Internal: Core's character splitter can return the whole text as one unit on a runtime without `Intl.Segmenter`, and an internal entry carries it, with whether it splits by grapheme, for Charts. Lint allows the entry in Core, Lab and Charts. `characterCount`, `firstCharacter` and `truncateCharacters` are unchanged, and apps import nothing new.

@marie-lucas
