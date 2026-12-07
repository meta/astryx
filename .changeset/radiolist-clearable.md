---
'@astryxdesign/core': patch
---

[feat] RadioList takes `isClearable`: a click, a tap or Space on the checked radio clears the group and `onChange` receives `null`. The arrow keys, Enter and focus never clear, the group stays a radio group, and after a clear its radios are one Tab stop, entered on the first radio. A held Space clears once, and in a clearable SelectableCardGroup too. Without `isClearable`, nothing changes: `RadioListProps`, the component's own props type and `RadioListContextValue` keep their string-only shapes.

@cixzhang
