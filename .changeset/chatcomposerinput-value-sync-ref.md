---
'@astryxdesign/core': patch
---

[fix] ChatComposerInput no longer shows its placeholder over text the page sets, such as a draft loaded by a click, for one frame. The controlled `value` now reaches the editor from a ref callback in the commit that holds it, in place of an Effect.

@cixzhang
