---
'@astryxdesign/core': patch
---

[perf] A DropdownMenu or Popover shown as a bottom sheet no longer downloads its sheet when the page renders on a desktop. The sheet loads at the trigger's first intent: a mouse or pen entering it, any pointer down, focus, or an open. On a compact touch screen it also loads once the page goes idle, so a first tap opens the sheet as fast as before. A Popover with a render-function trigger still loads its sheet at render.

@cixzhang
