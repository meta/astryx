---
'@astryxdesign/core': patch
---

[fix] Tooltip and HoverCard: when a finger taps outside a trigger and that moves focus into the trigger's text field (a `<label>`, or an app button that calls `focus()`), the tooltip or card stays closed, as it does for a tap on the field itself, so it does not open over the field while the on-screen keyboard rises.

@cixzhang
