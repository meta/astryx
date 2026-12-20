---
'@astryxdesign/core': patch
---

[fix] Focus traps, a DropdownMenu's header and footer, focus return, and a bottom sheet's first focus and autofocus field now read one check for whether a control is rendered. In every browser, focus traps, menu headers and footers, SideNav and focus return's first stop no longer stop on a `visibility: collapse` control, and a bottom sheet's first focus and its autofocus field skip a `visibility: hidden` or `visibility: collapse` control, which the browser cannot focus. In a browser without `checkVisibility()`: focus traps, a bottom sheet's first focus and autofocus field, and focus return's first stop skip a control inside an ancestor that does not display; focus return counts a control inside a dialog shown as a popover or displayed while closed, as focus traps already did; and a menu's header and footer count a control inside a popover nested in them.
@cixzhang
