---
'@astryxdesign/core': patch
---

[fix] A standalone `StatusDot` with a `tooltip` is now a button in the tab order, named by its `label`, so keyboard users reach the tooltip: focus previews it, and a click, tap, Enter, or Space pins it until Escape, a second press, or focus leaving. Before, the dot had no tab stop and its tooltip opened on hover or touch only. A dot inside a button, link, menu item, tree item, tab, option, or other control stays an image with no tab stop.

@cixzhang
