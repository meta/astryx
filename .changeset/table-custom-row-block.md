---
'@astryxdesign/cli': patch
---

[docs] A new `Table — Custom Row` block shows how to render your own row with a Table plugin: a cancelled order becomes one full-width row with a message. `transformBodyCell` sets `isContentSuppressed` so the column renderers do not run for that row, and `transformBodyRow` replaces the row's cells with one `TableCell` that spans every column. Read it with `astryx template TableCustomRowTable`.

@humbertovirtudes
