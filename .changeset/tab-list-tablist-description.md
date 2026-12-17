---
'@astryxdesign/core': patch
---

[fix] TabList: with `role="tablist"`, an `aria-describedby` now describes the tablist itself, as `aria-label` and `aria-labelledby` already name it, so a screen reader reads the description when focus enters the tabs. Before, it landed on the wrapper around them, where no screen reader reads it. The navigation pattern is unchanged.

@cixzhang
