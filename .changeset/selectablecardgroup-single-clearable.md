---
'@astryxdesign/core': patch
---

[feat] SelectableCardGroup takes `type="singleClearable"`: a single choice where a click, a tap or Space on the chosen card clears it and `onChange` receives `null`. Enter, the arrow keys and focus never clear, the group stays a radio group, and after a clear the cards are one Tab stop.

@cixzhang
