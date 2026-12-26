---
'@astryxdesign/core': patch
---

[fix] A cut label that is a single number in Arabic-Indic digits (Arabic, Persian or Urdu), such as `١٢٬٣٤٥٫٦٧` or `٢٠٢٦/١٢/٢٦`, keeps its first digits. Button, Badge, Token, SegmentedControl, Table headings, DropdownMenu sub-menus and the other components that cut a label gave such a label right-to-left direction, so the ellipsis hid the start of the number. Uncut text, and a number with a sign such as `٤٥٪`, look as before.

@cixzhang
