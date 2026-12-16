---
'@astryxdesign/core': patch
---

[fix] PowerSearch: the exported `PowerSearchToken` and the popover field's item labels, which a removal announcement reads, now write an `integer` or `float` value as the field's own token does: unrounded, with no grouping and no `units`. `1234567` with `units: 'ms'` now reads "1234567" on every token and in "Removed Size: over 1234567", where these said "1,234,567 ms". A locale that writes other digits or another decimal mark keeps them. `formatFilterValue` (`@astryxdesign/core/PowerSearch/utils`) is unchanged.

@cixzhang
