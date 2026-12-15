---
'@astryxdesign/core': patch
---

[fix] RadioList: in a group with no value, a mouse, pen or touch press on an option's radio keeps focus on that radio. Before, a press on the radio of an option other than the first or last moved focus to the first option, which scrolled a long list back to the top and lost the press's click, so nothing was selected. Keyboard entry into an unselected group still lands on the first option, or the last on Shift+Tab.

@lumpen-mya
