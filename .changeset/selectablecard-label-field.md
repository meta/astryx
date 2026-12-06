---
'@astryxdesign/core': patch
---

[feat] SelectableCard takes `labelField`: a TextInput or TextArea that takes the label's place, as in a "Something else" option. The card's `label` names it and is its placeholder; focusing it or typing in it picks the card; it is reachable by Tab only while the card is picked; a printable key on the card's radio or checkbox moves into it and ↑ at its start moves back; the card's control is described by what was typed; and both the card's value and the text submit. Inside a `labelField`, TextInput and TextArea take their `id` from the card, show no Field label, description, counter, over-limit state or status of their own, and warn once in development when given a status or an `id`. A caller's `aria-labelledby` on the field follows the card's label.

@cixzhang
