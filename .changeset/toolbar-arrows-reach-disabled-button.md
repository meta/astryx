---
'@astryxdesign/core': patch
---

[fix] Toolbar's arrow keys, Home and End now reach a disabled Button placed in a toolbar slot (a ButtonGroup inside a toolbar keeps its own arrow keys), so a keyboard user can land on it, hear that it is unavailable, and read the reason in its tooltip. The Button stays inert: Enter, Space and a click do nothing (#14167).

@mangeshraut712
