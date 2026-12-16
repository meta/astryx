---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Selected Item, TreeList, and Command Palette rows, as well as checked CheckboxList and RadioList rows, now use semibold text instead of regular text in Neutral. The fill stays the same. To keep regular text, extend `neutralTheme` and set `fontWeight: 'var(--font-weight-normal)'` on the `selected` state of `item`, `tree-list-item-label`, and `command-palette-item`.
@rubyycheung
