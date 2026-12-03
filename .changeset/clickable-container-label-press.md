---
'@astryxdesign/core': patch
---

[fix] A click on the label of an editable form control inside a clickable card, a selectable card, or a list row with `onClick` or a delegated control (and no role set by its parent), or in an `href` list row under a touch primary pointer, now toggles only that control. Before, the card or row also ran its own action, because the browser sends a label click to its control and the container did not count the label as part of it.

@cixzhang
