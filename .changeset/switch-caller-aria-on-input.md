---
'@astryxdesign/core': patch
---

[fix] A caller's ARIA attributes on Switch, such as `aria-label`, now reach the switch input. Before, every caller ARIA attribute other than `aria-labelledby` and `aria-describedby` landed on the field wrapper, where it named and described nothing, so an `aria-label` meant to rename the switch was ignored by assistive technology. The switch's own disabled, busy, required and invalid states still win over a caller's. The `isDisabled` and `ref` docs now say that a disabled switch stays focusable and does not submit, and that `ref` reaches the input.

@cixzhang
