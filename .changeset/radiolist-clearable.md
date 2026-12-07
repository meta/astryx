---
'@astryxdesign/core': patch
---

[feat] RadioList takes `isClearable`: a click, a tap or Space on the checked radio clears the group and `onChange` receives `null`. The arrow keys, Enter and focus never clear, the group stays a radio group, and after a clear its radios are one Tab stop. A held Space clears once, and in a clearable SelectableCardGroup too. Without `isClearable`, nothing changes: `RadioListProps` and `RadioListContextValue` keep their string-only shapes, and the clearable props are the new `RadioListClearableProps`.

@cixzhang
