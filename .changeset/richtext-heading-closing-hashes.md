---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor and RichTextView: a Markdown heading's closing `#`s are no longer part of its text, as in core Markdown, so `## Setup ##` reads "Setup". An unchanged heading still exports exactly as written. Heading text that ends in a space and `#`s is escaped on export, so it reads back as text.

@cixzhang
