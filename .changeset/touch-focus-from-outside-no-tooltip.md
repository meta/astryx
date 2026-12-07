---
'@astryxdesign/core': patch
---

[fix] Tooltip and HoverCard: when a finger or pen taps elsewhere in the trigger's own document and that moves focus into the trigger's text field (a `<label>`, or an app button that calls `focus()`), the tooltip or card stays closed under the default `touchTrigger`, so it does not open over the field while the on-screen keyboard rises. A tap in another document, such as an iframe, still opens it.

@cixzhang
