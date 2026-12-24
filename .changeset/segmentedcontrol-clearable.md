---
'@astryxdesign/core': patch
---

[feat] SegmentedControl takes `isClearable`: a click, a tap or Space on the selected segment clears the control and `onChange` receives `null`; the selected surface fades out in place. Enter, the arrow keys, Home, End and a drag that lifts on the selected segment never clear, and after a clear the control is one Tab stop. Without `isClearable`, behavior and the prop types are unchanged.

@cixzhang
