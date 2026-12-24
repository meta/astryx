---
'@astryxdesign/core': patch
---

[feat] Table: a column with a custom `renderCell` no longer turns row virtualization off. Every row must fit `rowHeight`; when a mounted row is taller, the Table renders every row and warns in development, as before. A row-number column that doesn't count from 1 still turns it off, and column virtualization is unchanged.

@bezabyte
