---
'@astryxdesign/core': patch
---

[fix] A focused `Link` keeps keyboard focus when it becomes disabled, and when it is enabled again if the element it then renders can take focus, instead of focus falling to the page. The Link swaps between an anchor, a plain disabled anchor and a button as it changes, and focus follows to the element it renders next when that element can take focus. A caller's `tabIndex` keeps its place in the tab order while disabled. A Link whose destination is rejected, or one that inherits a link role with no `href` and uses no custom link component, renders an anchor without `href` when enabled, which takes focus only when the caller sets `tabIndex`.

@korkt-kim
