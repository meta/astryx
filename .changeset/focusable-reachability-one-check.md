---
'@astryxdesign/core': patch
---

[fix] Focus traps, a DropdownMenu's header and footer, focus return and a bottom sheet's first focus now read one check for whether a control is rendered. In a browser without `checkVisibility()`: focus traps and a bottom sheet's first focus skip a control inside an ancestor that does not display, as focus return already did; focus return counts a control inside a dialog shown as a popover or displayed while closed, as focus traps already did; and a bottom sheet's first focus skips a `visibility: hidden` control. In a browser with `checkVisibility()`, where they already agreed, nothing else changes.
@cixzhang
