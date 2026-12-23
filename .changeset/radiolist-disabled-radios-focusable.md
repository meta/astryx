---
'@astryxdesign/core': patch
---

[fix] RadioList: an individually disabled option stays focusable with `aria-disabled="true"`, as options of a disabled group already do, so keyboard and screen-reader users can reach it and hear that it is unavailable. It still can't be selected and never submits its value, and a required group whose options are all disabled no longer blocks its form.

Reported by:

@azure-553
