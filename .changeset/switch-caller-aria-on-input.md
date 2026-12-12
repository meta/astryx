---
'@astryxdesign/core': patch
---

[fix] A caller's ARIA attributes on Switch, such as `aria-label`, now reach the switch input, except `aria-checked`, which is dropped, and the four states the switch sets itself (`aria-disabled`, `aria-busy`, `aria-required`, `aria-invalid`), where the switch's value wins. Before, every caller ARIA attribute other than `aria-labelledby` and `aria-describedby` landed on the field wrapper, where it named and described nothing, so an `aria-label` meant to rename the switch was ignored by assistive technology. A caller's `aria-checked` is dropped because the switch's native checked state reports on and off. A disabled Switch also no longer runs a caller's pointer, mouse or other event handlers (focus and blur excepted), as a natively disabled control runs none; before, only click and key handlers were withheld. The `isDisabled` docs now add that a disabled switch does not block a required form, the `disabledMessage` docs that its reason joins the switch description, and the `ref` docs that `ref` reaches the input.

@cixzhang
