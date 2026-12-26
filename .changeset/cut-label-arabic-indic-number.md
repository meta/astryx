---
'@astryxdesign/core': patch
---

[fix] A cut label that is a number in Arabic-Indic digits (Arabic, Persian or Urdu) keeps its first digits. Button, Badge, Token, SegmentedControl, Table headings and DropdownMenu sub-menus gave such a label right-to-left direction, so the ellipsis hid the start of the number. The digits now count as a number, not as right-to-left letters, as European digits do; a label with right-to-left words is cut as before.

@cixzhang
