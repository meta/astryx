---
'@astryxdesign/core': patch
---

[fix] On a phone or tablet, a pen's tap just past a ButtonGroup or ToggleButtonGroup member, and a finger's or a pen's tap just past an AlertDialog action, now presses that member or action, inside its 44 px touch target. Before, the group or the dialog took the press and ran nothing.

@cixzhang
