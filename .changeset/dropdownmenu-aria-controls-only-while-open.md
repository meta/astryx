---
'@astryxdesign/core': patch
---

[fix] DropdownMenu and MoreMenu: the Button trigger sets `aria-controls` only while its menu is open, and removes it when the menu closes. Before, a closed trigger still named the hidden menu, or with a header or footer the hidden popover. A `renderTrigger` control still receives `aria-controls` in its props.
@cixzhang
