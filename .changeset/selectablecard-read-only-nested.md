---
'@astryxdesign/core': patch
---

[fix] SelectableCard: a click or Space on a read-only control inside a card, such as a read-only `CheckboxInput`, no longer selects the card or picks it in its group. The control keeps its own presses, as for any other control inside a card.

@cixzhang
