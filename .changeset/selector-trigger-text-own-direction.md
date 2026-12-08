---
'@astryxdesign/core': patch
---

[fix] On a right-to-left page, a Latin placeholder or value in a Selector, MultiSelector or ComplexSelector trigger keeps the order it was written in, so `Select a fruit...` no longer reads `...Select a fruit`. Text in one script takes its own direction, and the trigger keeps the page's alignment.

@cixzhang
