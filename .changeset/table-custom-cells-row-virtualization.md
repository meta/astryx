---
'@astryxdesign/core': patch
---

[feat] Table: a column with a custom `renderCell`, and the `useTableRowStatus` column, no longer turn row virtualization off. In a windowed Table these cells render on one line, truncated like default cells, and every row is at least `rowHeight` tall; set `textOverflow="wrap"` to keep wrapping, which renders every row. Existing virtualized Tables with long text in a custom cell look different: that text now stays on one line and truncates instead of wrapping. When mounted rows differ in height, the Table renders every row and warns in development, as before. A Table that also passes `accessibility={tableAccessibilityGrid}` now windows these rows, so the grid module turns off and the table keeps its native Tab order. A row-number column that doesn't count from 1 still turns it off, and column virtualization is unchanged.

@bezabyte
