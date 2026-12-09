---
'@astryxdesign/core': patch
---

[fix] A part of a component that loads on demand no longer takes the whole app down when its download fails. Before, if the network dropped the code for Timestamp's details card, ProgressBar's mark tooltips, the bottom sheets of DropdownMenu, ContextMenu, Popover, Tokenizer and PowerSearch, or Item's swipe actions, React unmounted every component on the page. Now only that part is missing: the timestamp, the mark and the trigger stay, development builds warn once, and the next use tries the download again.

@cixzhang
