---
'@astryxdesign/core': patch
---

[fix] In a toolbar, arrow keys no longer select a segment; press Space or Enter. The same holds for Pagination's page dots, and Home and End select nothing there either; a click still selects. Toolbar: the arrow keys now move through a nested SegmentedControl, TabList, ButtonGroup, or Pagination's dots and on to the toolbar's other controls: at the nested control's first and last item it no longer wraps on the toolbar's arrow keys, and leaves the key to the toolbar. Before, in a horizontal toolbar the arrow keys stayed inside the nested control, so the toolbar's other controls could not be reached from the keyboard; in a vertical toolbar they already moved through a SegmentedControl or Pagination's dots, selecting each segment or page on the way. Outside a toolbar, and in a popover or dialog a toolbar opens, these controls wrap and select as before. `useListFocus` yields the edge key the same way for any list in a `role="toolbar"`'s row other than a nested toolbar; the element with `role="toolbar"` is expected to handle its own arrow keys.

@kyu-rong
