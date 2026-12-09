---
'@astryxdesign/core': patch
---

[fix] useTableColumnResize: the config takes the row type, so `useTableColumnResize<Row>({columns})` compiles with columns typed `TableColumn<Row>[]`, and the row type is inferred from typed columns. (#14672)
@imdreamrunner
