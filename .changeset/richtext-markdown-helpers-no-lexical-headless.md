---
'@astryxdesign/richtext': patch
---

[chore] The Markdown helpers (`markdownToEditorStateJSON`, `editorStateJSONToMarkdown`) need only `lexical` and `@lexical/markdown`. `@lexical/headless` is no longer a peer dependency, so installing RichText's peers for these helpers no longer brings in `happy-dom`. The helpers return the same output as before, and an app that keeps `@lexical/headless` installed is not affected.

@cixzhang
