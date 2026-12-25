---
'@astryxdesign/core': patch
---

[fix] On touch screens, a control's invisible touch band no longer adds scrollable overflow. A ScrollableArea, sheet or other scroll area whose content fits no longer scrolls by a few pixels, or becomes a keyboard stop, because a Button, CheckboxInput, Switch or list row at its end grows its touch target toward 44 px. On touch only, a Button with a text label in a baseline-aligned row now aligns by its box rather than its label text, so its label can sit 1 to 5 px higher.

@cixzhang @jiunshinn @duytbp
