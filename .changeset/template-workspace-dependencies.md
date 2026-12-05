---
'@astryxdesign/cli': patch
---

[fix] Template receipts count dependencies declared from the destination through its workspace root and scope installs to the receiving package. On Windows, paths that still require shell-specific quoting after workspace selection use PowerShell syntax.

@jonxsong
