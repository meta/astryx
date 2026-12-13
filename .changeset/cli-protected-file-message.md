---
'@astryxdesign/cli': patch
---

[fix] Config errors from `astryx init` and `astryx experimental icon use`, and upgrade codemod warnings, now show an ignored file as `protected (excluded by .gitignore)` instead of `protected by excluded by .gitignore`. Other protection reasons, such as a symbolic link or a path outside the operation root, read the same way.

@dante01yoon
