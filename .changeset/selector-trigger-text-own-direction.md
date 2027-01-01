---
'@astryxdesign/core': patch
---

[fix] On a right-to-left page, a Latin selected label in a Selector without `renderValue`, such as a product name that comes from data, keeps the order it was written in and is cut at its end: `iPhone 15 Pro Max 256GB` no longer shows as `… Pro Max 256GB`, and `C++` no longer reads `++C`. The same holds for a Latin placeholder string in a Selector, MultiSelector or ComplexSelector trigger and for a ComplexSelector's `triggerLabel` text. That text takes its own direction when it is in one script, and the trigger keeps the page's alignment.

@cixzhang
