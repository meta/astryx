---
'@astryxdesign/cli': patch
---

[fix] When a theme's package is not installed and a local theme or another package has the same name, the install hint for `theme add` and `doctor` now includes `--package <package>`. Following the suggested command adds the package theme instead of the shadowing local theme.

@dante01yoon
