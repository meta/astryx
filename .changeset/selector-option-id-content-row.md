---
'@astryxdesign/core': patch
---

[docs] SelectorOption: the `ref` entry now says that a caller `id` lands on the content row, not on the option the listbox announces, so `aria-activedescendant` and `aria-controls` must not point at it. No behavior change.

@cixzhang
