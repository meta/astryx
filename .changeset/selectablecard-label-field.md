---
'@astryxdesign/core': patch
---

[feat] SelectableCard takes `labelField`: a TextInput or TextArea that takes the label's place, as in a "Something else" option. The card's `label` names it and is its placeholder; focusing it or typing in it picks the card; it is reachable by Tab only while the card is picked; a printable key on the card's radio or checkbox moves into it and ↑ at its start moves back (↑ leaves an email field only when it's empty, since an email field reports no caret); the card's control is described by what was typed, except in a password field; and both the card's value and the text submit. Inside a `labelField`, TextInput and TextArea show no Field label, description, counter, over-limit state or status of their own, and warn once in development when given a status. A caller's `aria-labelledby` on the field follows the card's label.

@cixzhang
