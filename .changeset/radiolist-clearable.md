---
'@astryxdesign/core': patch
---

[feat] RadioList takes `isClearable`: a click, a tap or Space on the checked radio clears the group and `onChange` receives `null`. The arrow keys, Enter and focus never clear, the group stays a radio group, and after a clear its radios are one Tab stop. Without `isClearable`, nothing changes.

@cixzhang
