---
'@astryxdesign/richtext': patch
---

[feat] RichTextEditor and RichTextView: `plugins` also takes an object of named plugins. An entry keyed `history`, `list`, `link`, `table` or `tabIndentation` replaces that built-in plugin in RichTextEditor, and a `table` entry replaces the built-in table plugin in RichTextView, so a product can bring Lexical's `HistoryPlugin` with its own settings. The new `RichTextEditorTablePlugin` is the built-in table plugin; pass it with `hasCellMerge` to keep merged cells while keeping RichText's table layout. Other entries render after the built-in plugins, in the object's key order. Plugin JSX works as before.

@ernestt @emilyhorsman @cixzhang
