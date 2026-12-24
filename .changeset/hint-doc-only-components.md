---
'@astryxdesign/cli': patch
---

[fix] When `astryx template` or `astryx docs` misses a name that `astryx component` opens only through its own doc file (such as `ContextMenuItem` or `ChatComposerTokenElement`), the suggestions now include `astryx component <Name>`, as they already do for other components.

@dante01yoon
