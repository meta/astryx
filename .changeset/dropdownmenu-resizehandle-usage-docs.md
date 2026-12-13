---
'@astryxdesign/core': patch
---

[docs] `DropdownMenu` and `ResizeHandle` each get a short usage example, so the default `astryx component` answer prints a Usage section for them though neither has a required prop. The first sentence of `DropdownMenu`'s `items` row says to pass `items` or compound `children`, not both, and `ResizeHandle`'s `resizable` row says the handle resizes nothing without it, so the CLI's one-sentence summary carries both. `Table`'s `scrollWrapper` row says that a wrapper of your own turns off windowing of rows and columns and loading more rows.

@nynexman4464
