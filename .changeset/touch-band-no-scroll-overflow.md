---
'@astryxdesign/core': patch
---

[fix] On touch screens, a small control's invisible touch band no longer adds scrollable overflow. A ScrollableArea, sheet or other scroll area whose content fits no longer scrolls by a few pixels, or becomes a keyboard stop, because a Button, IconButton, CheckboxInput, Switch, SegmentedControl item, Pagination dot or InfoTip at its end grows its touch target toward 44 px. List and radio rows are unchanged, so content inside them stays reachable. On touch only, a Button with a text label in a baseline-aligned row now aligns by its box rather than its label text, so its label can sit 1 to 5 px higher.

@cixzhang @jiunshinn @duytbp
