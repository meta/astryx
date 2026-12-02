---
'@astryxdesign/core': patch
---

[fix] In pointer menus (`DropdownMenu`, `ContextMenu`, and `BreadcrumbItem` overflow menus) that mix icon rows with `DropdownMenuCheckboxItem` or `DropdownMenuRadioItem` rows, icon rows now size and center their start slot to match the choice indicator column so labels start on one edge. Plain rows without a leading icon keep row padding, icon-only menus and nested submenus stay independent, and coarse-pointer menus leave icon slots at their own width.

@jiunshinn
