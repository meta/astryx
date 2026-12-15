---
'@astryxdesign/core': patch
---

[fix] RadioList: a mouse, pen or touch press on an option in a group with no value keeps focus on that option. Before, focus moved to the first option, which scrolled a long list back to the top and lost the press's click, so nothing was selected. Keyboard entry into an unselected group still lands on the first option, or the last on Shift+Tab.

@lumpen-mya
