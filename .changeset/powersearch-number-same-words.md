---
'@astryxdesign/core': patch
---

[fix] PowerSearch: `formatFilterValue` (`@astryxdesign/core/PowerSearch/utils`), which the exported `PowerSearchToken` and the popover field's item labels use, now writes an `integer` or `float` value as the field's own token does: unrounded, with no grouping and no `units`, so `1234567` with `units: 'ms'` reads "1234567" in both places instead of "1,234,567 ms" in one. A locale that writes other digits or another decimal mark keeps them.

@cixzhang
