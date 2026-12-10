---
'@astryxdesign/core': patch
---

[fix] A part of a component that loads on demand no longer takes the whole app down when its download fails. Before, if the network dropped the code for Timestamp's details card, ProgressBar's mark tooltips, the bottom sheets of DropdownMenu, ContextMenu, Popover, Tokenizer and PowerSearch, or Item's swipe actions, React unmounted every component on the page. Now only that part is missing and development builds warn once. A sheet that fails to load closes again, so its trigger keeps working, and the next press downloads it again. The Timestamp card, the mark tooltips and the swipe actions stay missing until the page reloads, while the timestamp, the mark and the row stay.

@cixzhang
