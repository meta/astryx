---
'@astryxdesign/richtext': patch
---

[feat] `RichTextMarkdownExtension` is a plain `{name, plugin}` object. `createRichTextExtension` still makes one and still refuses a plugin that declares a transform; an extension written by hand works too, and the editor, the view or `markdownToEditorStateJSON` refuses its plugin when it first uses it. A `RichTextEditor` or `RichTextView` swizzled from this release on accepts an extension the package made, and the reverse; swizzle a copy made from an earlier release again. Every extension that compiles today still compiles.

@cixzhang
