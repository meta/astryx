---
'@astryxdesign/core': patch
---

[fix] On a right-to-left page, a Latin placeholder in a Selector, MultiSelector or ComplexSelector trigger keeps the order it was written in, so `Select a fruit...` no longer reads `...Select a fruit`. The same holds for a Selector's selected label without `renderValue` and for a ComplexSelector's `triggerLabel` text. Text in one script takes its own direction, and the trigger keeps the page's alignment.

@cixzhang
