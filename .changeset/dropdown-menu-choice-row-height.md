---
'@astryxdesign/core': patch
---

[fix] `DropdownMenuCheckboxItem` and `DropdownMenuRadioItem` now share `DropdownMenuItem`'s per-size block padding and use the `sm` (20 px) indicator across `sm`, `md`, and `lg` menus, so choice rows match action row heights (28 / 32 / 36 px with a fine pointer) in mixed menus.

@jiunshinn
