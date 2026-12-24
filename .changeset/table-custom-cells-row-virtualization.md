---
'@astryxdesign/core': patch
---

[feat] Table: a column with a custom `renderCell`, and the `useTableRowStatus` column, no longer turn row virtualization off. In a windowed Table these cells render on one line, truncated like default cells, and every row is at least `rowHeight` tall; set `textOverflow="wrap"` to keep wrapping, which renders every row. When mounted rows differ in height, the Table renders every row and warns in development, as before. A row-number column that doesn't count from 1 still turns it off, and column virtualization is unchanged.

@bezabyte
