---
'@astryxdesign/richtext': patch
---

[feat] New `RichTextEditorSelectionToolbar`, rendered in `RichTextEditor`'s `plugins` slot, shows formatting beside a selection with visible text while the editor is editable and focused: bold, italic, underline, strikethrough, inline code, and Link, with the same commands, glyphs, and link popover as `RichTextEditorToolbar`. It never takes focus when it appears. Alt+F10 (⌥F10) moves focus into it, arrow keys move along it, and Escape returns focus to the editor with the selection kept. It sits beside the selection as an anchored layer: it overlays the document without reflowing it, scrolls with the text, is never clipped by the field, and hides while the selection is scrolled out of view. Read-only and disabled editors show none.

Link is always on, except in a selection of table cells or while a `link` entry of `<></>` turns the editor's built-in link plugin off. Its one prop, `hasNewTabLinks` (default `true`), matches the toolbar's, and it takes base props and a `ref` as the toolbar does. To turn the bar off, leave the plugin out. It names itself "Selected text", translated.

@emilyhorsman @ernestt @cixzhang
