---
'@astryxdesign/core': patch
---

[fix] `Citation` now keeps a caller-supplied `role` and `aria-label` on its root instead of replacing them with its default role (`doc-noteref` with a link, `group` without one) and translated name. Citations without either prop keep the defaults.

@r1shabhsharma05
