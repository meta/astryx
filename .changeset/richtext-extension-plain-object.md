---
'@astryxdesign/richtext': patch
---

[feat] `RichTextMarkdownExtension` is a plain `{name, plugin}` object. `createRichTextExtension` still makes one and still refuses a plugin that declares a transform; an extension written by hand works too, and the editor, the view or a serializer refuses its plugin when it first uses it. A swizzled `RichTextEditor` or `RichTextView` accepts an extension the package made, and the reverse. Every extension that compiles today still compiles.

@cixzhang
