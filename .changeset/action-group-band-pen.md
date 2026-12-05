---
'@astryxdesign/core': patch
---

[fix] On a phone or tablet, a pen's tap just past a ButtonGroup or ToggleButtonGroup member, and a finger's or a pen's tap just past an AlertDialog action, now presses that member or action, inside its 44 px touch target. Before, such a tap ran nothing: a group left a pen's press on its band to the group root, and the dialog took the press and hit-tested only the actions' own boxes.

@cixzhang
