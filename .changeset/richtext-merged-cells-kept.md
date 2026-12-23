---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor and RichTextView keep merged table cells. Before, a table with merged cells (`colSpan`, `rowSpan`) from content made elsewhere was split into single cells when it opened or was pasted, so saving it lost the merges. To split them as before, pass `plugins={{table: <RichTextEditorTablePlugin hasCellMerge={false} />}}`. Pasting cells onto a merged cell keeps every pasted cell, and the Markdown export writes every row at full width, with a merged cell's content in its top-left cell and the cells it covers empty; that Markdown reads back with the cells split. Spans above 1,000 export as 1,000.

@emilyhorsman @ernestt
