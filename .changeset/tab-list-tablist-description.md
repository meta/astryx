---
'@astryxdesign/core': patch
---

[fix] `TabList`: with `role="tablist"`, a caller's `aria-describedby`, `aria-description`, `aria-details`, `aria-owns`, `aria-roledescription` and `aria-keyshortcuts` now go to the tablist itself, as `aria-label` and `aria-labelledby` already do, so a screen reader reads the description when focus enters the tabs. Before, they stayed on the wrapper around the tabs, where no screen reader reads them. The navigation pattern is unchanged.

@cixzhang
