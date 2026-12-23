---
'@astryxdesign/richtext': patch
---

[feat] RichTextEditor and RichTextView: `plugins` also takes an object of named plugins. An entry keyed `history`, `list`, `link`, `markdownShortcuts`, `table` or `tabIndentation` replaces that built-in plugin in RichTextEditor (only a React element is an entry, so an absent, `null`, `false` or other value keeps it, and an empty fragment (`<></>`) entry leaves it out; a `markdownShortcuts` entry also replaces the list-item shortcuts), and a `table` entry replaces the built-in table plugin in RichTextView, so a product can bring Lexical's `HistoryPlugin` with its own settings. The new `RichTextEditorTablePlugin` is the built-in table plugin; pass it with `hasCellMerge={false}` to split merged cells while keeping RichText's table layout. Other entries render after the built-in plugins, in the object's key order. Plugin JSX still works and now renders after every built-in plugin, including the character counter. When the plugin in the `history` slot changes to another component or key, the toolbar's Undo and Redo turn off until the new history announces steps, which Lexical's `HistoryPlugin` does when it records an edit. `hasMarkdownShortcuts` is deprecated: shortcuts stay on by default, `plugins={{markdownShortcuts: <></>}}` turns them off, and the prop keeps working as released.

@ernestt @emilyhorsman @cixzhang
