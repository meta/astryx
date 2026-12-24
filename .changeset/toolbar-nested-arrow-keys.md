---
'@astryxdesign/core': patch
---

[fix] In a toolbar, arrow keys no longer select a segment; press Space or Enter. The same holds for Pagination's page dots. Toolbar: the arrow keys now reach every control in a toolbar that holds a SegmentedControl, a TabList, or Pagination's dots. They move focus through the nested control and out the other side: at its first and last item the nested control no longer wraps on the toolbar's arrow keys, and leaves the key to the toolbar. Home and End stay in the nested control and select nothing there either; a click still selects. Before, the arrow keys stayed inside the nested control, so the toolbar's other controls could not be reached from the keyboard. Outside a toolbar, and in a popover or dialog a toolbar opens, these controls wrap and select as before. `useListFocus` yields the edge key the same way for any list in a `role="toolbar"`'s row; the element with `role="toolbar"` is expected to handle its own arrow keys.

@kyu-rong
