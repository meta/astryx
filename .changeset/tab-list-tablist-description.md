---
'@astryxdesign/core': patch
---

[fix] `TabList`: with `role="tablist"`, every `aria-*` attribute a caller gives, except `aria-hidden`, now goes to the tablist itself, as `aria-label` and `aria-labelledby` already do. A caller's `aria-describedby` or `aria-description` now describes the tablist, so a screen reader reads it when focus enters the tabs. Before, these attributes stayed on the wrapper around the tabs, where they did not apply to the tablist. `aria-hidden` still hides the whole TabList. The navigation pattern is unchanged.

@cixzhang
