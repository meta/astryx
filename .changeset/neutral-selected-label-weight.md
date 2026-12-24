---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
---

[feat] In Neutral, selected Item, ListItem, TreeList, and Command Palette labels change from regular (400) to semibold (600). Item and ListItem descriptions inherit the same weight. Checked CheckboxListItem and RadioListItem labels stay regular, including checkbox items used on their own in a List. The checkmark or radio dot shows the checked state. Selected task rows and rows with a separate checkbox still use semibold. The soft selected fill, Table, and other shipped themes are unchanged.

Core exposes the `checkbox-list-item` theme target on built-in checkbox choice rows, including standalone rows. They keep the existing `item` and `list-item` targets.

To keep the previous regular weight, extend `neutralTheme`. Set `fontWeight: 'var(--font-weight-normal)'` in `components.item.selected[':where(:not(.astryx-checkbox-list-item, .astryx-radio-list-item))']`, `components['tree-list-item-label'].selected`, and `components['command-palette-item'].selected`.
@rubyycheung
