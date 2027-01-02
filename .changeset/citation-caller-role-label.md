---
'@astryxdesign/core': patch
---

[fix] `Citation` now keeps a caller-supplied `role` and `aria-label` on its root instead of replacing them with the default note role and translated name. Citations without either prop keep the defaults.

@r1shabhsharma05
