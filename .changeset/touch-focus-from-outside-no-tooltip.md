---
'@astryxdesign/core': patch
---

[fix] Tooltip and HoverCard: after a finger or pen press anywhere in the trigger's document, followed only by typing, focus that moves into the trigger's text field (from a `<label>`, or an app button that calls `focus()`) opens no tooltip or card under the default `touchTrigger`, so neither covers the field while the on-screen keyboard rises. The last press in the trigger's own document decides; a press in another document, such as an iframe, is not read. The press must be one the document's shared input record saw: it records presses only once a component that tracks input has mounted, and on a page where an older Astryx copy made that record it records none; in both cases the press on the trigger itself still decides, as before.

@cixzhang
