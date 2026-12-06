---
'@astryxdesign/core': patch
---

[fix] ChatComposerInput no longer shows its placeholder for one frame over a controlled `value` the page sets, such as a draft loaded by a click. The value now reaches the editor from a ref callback in the commit that holds it, in place of an Effect.

@cixzhang
