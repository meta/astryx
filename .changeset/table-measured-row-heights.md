---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] Table: `useTableRowsVirtualization` windows rows of different heights. `rowHeight` is now each row's minimum height and the estimate for rows that have not mounted; the Table measures each row when it mounts, so no row is clipped at `rowHeight` and one tall row no longer makes the Table render every row. Columns with a custom `renderCell`, the `useTableRowStatus` column and `textOverflow="wrap"` stay windowed, where they rendered every row before. Their text wraps as it did, and windowed Tables without custom cells still truncate. A Table with custom cells that also passes `accessibility={tableAccessibilityGrid}` now windows its rows, so the grid module turns off and the table keeps its native Tab order. The hook's options are unchanged.

@bezabyte @cixzhang
