---
'@astryxdesign/core': patch
---

[fix] Toast: a toast dismissed while it opens now leaves the stack. Dismissed before its entrance started, or as it started, the row could find no collapse to run: the browser started no transition, and the row waited for a transition end that never came, so an empty, zero-height row stayed in the viewport with the toast's text inside it. A row whose collapse the browser runs still waits for that collapse to end.

@vjeux
