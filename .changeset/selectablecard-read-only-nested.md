---
'@astryxdesign/core': patch
---

[fix] SelectableCard: a click or Space on a read-only native control or ARIA control that Core's shared interactive-element list names (a read-only `CheckboxInput` or text field, for example) inside a card no longer selects the card or picks it in its group. The control keeps its own presses, as for any other control inside a card.

@cixzhang
