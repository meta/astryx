---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
---

[feat] In Neutral, selected Item, ListItem, TreeList, and Command Palette labels change from regular (400) to semibold (600). Item and ListItem descriptions inherit the same weight. Checked CheckboxListItem and RadioListItem labels stay regular, including checkbox items used on their own in a List. The checkmark or radio dot shows the checked state. The soft selected fill, Table, and other themes are unchanged.

To keep the previous regular weight, extend `neutralTheme` and set `fontWeight: 'var(--font-weight-normal)'` in `components.item.selected`, `components['tree-list-item-label'].selected`, and `components['command-palette-item'].selected`.
@rubyycheung
