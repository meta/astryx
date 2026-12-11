---
'@astryxdesign/core': patch
---

[fix] Tooltip and HoverCard: after a finger or pen press anywhere in the page, followed only by typing, focus that moves into the trigger's text field (from a `<label>`, or an app button that calls `focus()`) opens no tooltip or card under the default `touchTrigger`, so neither covers the field while the on-screen keyboard rises. The press must be one the page's shared input record saw: it records presses only once a component that tracks input has mounted, and on a page where an older Astryx copy made that record it records none. A trigger in a second document, such as an iframe or a Picture-in-Picture window, does not read that record. In each of these cases the press on the trigger itself still decides, as before.

@cixzhang
