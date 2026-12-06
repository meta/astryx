---
'@astryxdesign/core': patch
---

[fix] `ChatLayoutScrollButton` with an empty `label` keeps its default accessible name ("Scroll to bottom") and renders icon-only, so a screen reader no longer announces an unnamed button.

@cixzhang
