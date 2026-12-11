---
'@astryxdesign/core': patch
---

[fix] useTableColumnResize: the config takes the row type, so `useTableColumnResize<Row>({columns})` compiles with columns typed `TableColumn<Row>[]`. (#14672)
@imdreamrunner
