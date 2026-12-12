---
'@astryxdesign/core': patch
---

[docs] `DropdownMenu`, `Popover`, `NumberInput` and `Drawer` docs match their keyboard and focus behavior: ArrowUp opens an anchored menu on its last enabled row, a sheet popover's fallback close shows when Tab reaches it, `NumberInput`'s step describes the step grid and its edge cases, and the `Drawer` names hasAutoFocus for `TextInput`, `TextArea` and `NumberInput`. (#14764)
@imdreamrunner
