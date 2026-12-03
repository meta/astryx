---
'@astryxdesign/core': patch
---

[fix] Button, IconButton, ToggleButton: a held Enter key is one press. A native button clicks on every auto-repeated Enter keydown, so holding Enter on a ToggleButton flipped it about 30 times a second and left it in whichever state the key came up on, and on a Button it ran `onClick` or `clickAction` over and over. The repeats are cancelled; on an enabled button, a caller's `onKeyDown` still sees them first. A disabled Button, or a busy one that is not interruptible, cancels Enter before the caller's handler, as before. (#8944)

@HelloOjasMutreja
