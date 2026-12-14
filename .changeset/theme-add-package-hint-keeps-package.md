---
'@astryxdesign/cli': patch
---

[fix] When `theme add`, `theme remove` or `theme use` refuses an added theme whose package is not installed, or doctor's theme-owners check reports one, and a local theme or another package has the same name, the `theme add` command in that hint now includes `--package <package>`, so following it adds the package theme instead of the shadowing local theme (or, when two packages share the name, being refused as ambiguous).
@dante01yoon
