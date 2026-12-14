---
'@astryxdesign/core': patch
---

[fix] `TableCell`: a cell with context actions inside a `Table`, such as every cell in an expandable row, no longer adds the browser's default 1px cell padding around its content. In cells other than a row's first and last, its text now lines up with the column header and with rows that have no actions, and the right-click area spans the cell's full width.

@cixzhang
