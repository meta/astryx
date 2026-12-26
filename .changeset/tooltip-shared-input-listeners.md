---
'@astryxdesign/core': patch
---

[chore] `Tooltip`, `InfoTip` and `useTooltip` hear the end of a press on their trigger through Core's shared input listeners. When a page's own window handler calls `stopImmediatePropagation()` on that event, the tooltip still hears it if Core's shared listener was added first.

@arshgupta340
