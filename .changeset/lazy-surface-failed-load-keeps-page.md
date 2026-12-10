---
'@astryxdesign/core': patch
---

[fix] A part of a component that loads on demand no longer takes the whole app down when its import fails. Before, if the network dropped the code for Timestamp's details card, ProgressBar's mark tooltips, the bottom sheets of DropdownMenu, ContextMenu, Popover, Tokenizer and PowerSearch, or Item's swipe actions, React unmounted every component on the page. Now only that part is missing, and development builds warn once. A sheet that fails to load closes again, so its trigger keeps working, and the next press loads it again. ContextMenu instead gives that next right-click or long press to the browser's own menu or callout, and the one after loads the sheet again. The timestamp stays, and its next hover or focus loads the card again. A ProgressBar mark stays with its label; its tooltip comes back after a page reload. An Item row stays, and its swipe actions load again when the row mounts again.

@cixzhang
