---
'@astryxdesign/core': patch
---

[fix] A held Enter is one press on eight more controls, in six components, that draw their own button: Collapsible's trigger, SideNavItem's action, collapsed-rail group and expand toggle, Item's and ClickableCard's actions, Tokenizer's bottom-sheet rows, and Table's row-expansion toggle. Holding Enter there no longer toggles or runs `onClick` again on every keyboard repeat.

@dante01yoon
