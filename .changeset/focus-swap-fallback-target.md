---
'@astryxdesign/core': patch
---

[chore] Core's internal focus-swap hook takes an optional fallback target for a swap in which no replacement attaches, so a focused control that moves into a menu already on the page hands focus to it. Lab Comments uses it in place of its own hand-off code. No public API or behavior change.

@cixzhang
