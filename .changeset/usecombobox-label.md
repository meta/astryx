---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] `useCombobox` takes an optional `label` option that names the listbox: `getListboxProps` returns it as the listbox's `aria-label`, so a caller writes no ARIA to name the list. Without `label`, a caller's own `aria-label` beside the spread stays as before.

@cixzhang
