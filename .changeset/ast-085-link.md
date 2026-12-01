---
'@astryxdesign/core': patch
---

[fix] A focused `Link` keeps keyboard focus when it becomes disabled and when it is enabled again, instead of focus falling to the page. The Link swaps between an anchor, a plain disabled anchor and a button as it changes, and focus now follows to the element it renders next. A caller's `tabIndex` keeps its place in the tab order while disabled.

@korkt-kim
