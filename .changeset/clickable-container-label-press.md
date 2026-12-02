---
'@astryxdesign/core': patch
---

[fix] A click on the label of a form control inside a clickable card, a selectable card, a token's end content, or a list row with `onClick`, `href` or a delegated control now toggles only that control. Before, the card, token or row also ran its own action, because the browser sends a label click to its control and the container did not count the label as part of it.

@cixzhang
