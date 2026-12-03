---
'@astryxdesign/richtext': patch
---

[fix] A markdown extension made with the package's `createRichTextExtension` and used in a swizzled RichTextEditor or RichTextView used to throw: the copy's `markdownToEditorStateJSON` failed with "Markdown plugin: entries must come from a compatible createMarkdownPlugin()", and a copied editor or view failed to draw the content. For a copy swizzled from this release on, it now works, in both directions. Each copy branded extensions with its own symbol; the brand is now a registered, versioned key, and the type carries one required brand member that is never present at runtime, so only `createRichTextExtension` makes an extension. A copy swizzled from an earlier release keeps its own brand and still reads nothing from a package-made extension: swizzle it again with `--overwrite`. No new props, exports or defaults.

@cixzhang
