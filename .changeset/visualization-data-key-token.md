---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs round filled legend and tooltip keys with `--radius-data-key`, which defaults to 2px in Core and doesn't scale with the theme's radius multiplier, instead of a literal 2px. The shared legend recipe uses the token too, so a theme that overrides it changes the keys.
@marie-lucas
