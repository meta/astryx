---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in PowerShell code, a string on one line ends at its own quote when it ends in a backslash, as `"C:\temp\"` does, and a quote escaped with a backtick or doubled stays inside its string.

@prathameshfuke
