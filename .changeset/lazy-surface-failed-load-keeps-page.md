---
'@astryxdesign/core': patch
---

[fix] A part of a component that loads on demand no longer takes the whole app down when its import fails. Before, if the network dropped the code for Timestamp's details card, ProgressBar's mark tooltips, the bottom sheets of DropdownMenu, ContextMenu, Popover, Tokenizer and PowerSearch, or Item's swipe actions, React unmounted every component on the page. Now only that part is missing, and development builds warn once. A sheet that fails to load closes again, so its trigger keeps working, and the next press loads it again. After a failed ContextMenu sheet, the next right-click or long press shows the browser's own menu or callout. The timestamp stays, and its next hover or focus loads the card again. A ProgressBar mark stays with its label, and its tooltip loads again when the bar mounts again. An Item row stays, and its swipe actions load again when the row mounts again.

@cixzhang
