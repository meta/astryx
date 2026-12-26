---
'@astryxdesign/core': patch
---

[fix] Table: resizing a column with `useTableColumnResize` no longer adds the width of `resizable: false` columns, or of columns that column windowing has not mounted, to the last resizable column. Before, each drag or resize key added it again, so the table kept growing. A `resizable: false` pixel column in a stretched table also keeps its rendered width through a resize, and returns to its declared width when the app clears `columnWidths` or loads other widths, such as another saved view. The table still grows when the last resizable column is at its minimum width.

@iamsandeepshekhawat
