---
'@astryxdesign/core': patch
---

[fix] Skeleton renders a `span` that lays out as a block, so a placeholder inside a line of text no longer breaks the paragraph around it in server-rendered pages. Its size, paint, and pulse are unchanged, and themes still target it as `skeleton`. CSS written against the `div` element itself no longer matches it, and CSS written against `span` elements now does. `SkeletonProps` and its `ref` are now typed for the `span` it renders (`HTMLSpanElement`), so code that spreads them onto a `div` needs its type updated.

@cixzhang
