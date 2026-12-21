---
'@astryxdesign/core': patch
---

[perf] A DropdownMenu, or a Popover whose trigger is a child element or an `anchorRef`, shown as a bottom sheet no longer downloads its sheet when the page renders. The sheet loads at the trigger's first intent: a mouse or pen entering it, any pointer down, focus, or an open. Until then the page downloads none of that sheet's code. The first tap still opens the full sheet once. A Popover with a render-function trigger still loads its sheet at render.

@cixzhang
