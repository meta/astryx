---
'@astryxdesign/core': patch
---

[fix] In Toolbar and ButtonGroup, the roving tab stop now moves to the control a click or script focuses, so Tab and Shift+Tab leave the group from there instead of stopping at the control that held the stop before. A disabled ButtonGroup member that takes focus keeps the stop, as a disabled Toolbar control already does. In a browser that does not focus a clicked button, such as Safari on macOS, a click still does not move the stop. After a click on a toolbar control, a nested TabList, SegmentedControl or AvatarGroup that renders again can put its own stop back beside the clicked control.

`useListFocus` with `hasRovingTabIndex`: `handleFocus` now gives the tab stop to the item that takes focus from a click or `focus()` call, as its documentation says ("keeps the roving tab stop in sync"); before, the item that already held the stop kept it. A disabled item takes the stop only when the list keeps a disabled stop. When two roving lists nest, the inner list places the stop for its own items, and an outer list that follows focus, such as Toolbar, keeps no other stop, so the row's one stop is the inner list's. TabList, TabMenu, TopNavMenu and AvatarGroup keep their stop on the selected or current item, as before; SegmentedControl and Pagination's dots keep theirs on the checked item.

@marie-lucas
