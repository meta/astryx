---
'@astryxdesign/core': patch
---

[fix] A focused `Link` keeps keyboard focus when it becomes disabled and when it is enabled again, instead of focus falling to the page. The Link swaps between an anchor, a plain disabled anchor and a button as it changes, and focus now follows to the element it renders next when that element can take focus. A Link whose destination is rejected renders no focusable element when enabled, so focus cannot stay on it then. A caller's `tabIndex` keeps its place in the tab order while disabled.

@korkt-kim
