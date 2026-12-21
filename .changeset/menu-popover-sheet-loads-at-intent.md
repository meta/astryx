---
'@astryxdesign/core': patch
---

[perf] A DropdownMenu or Popover shown as a bottom sheet no longer downloads its sheet when the page renders. The sheet loads at the trigger's first intent: a mouse or pen entering it, any pointer down, focus, or an open. A page whose sheet menus and popovers nobody opens downloads none of their sheet code, and the first tap still opens the full sheet once.

@cixzhang
