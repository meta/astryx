---
'@astryxdesign/core': patch
---

[fix] CodeBlock: code that a reader selects and copies no longer carries an invisible character (a zero-width space) on each empty line. An empty line now holds a line break, so its code is empty. For one selection range inside the code, CodeBlock writes the clipboard: the source text the range covers as plain text, plus one preformatted block for rich text editors. In ProseMirror, Lexical and Quill (Chromium and Firefox), that block pastes with each empty line drawn one time. In a diff, that copy leaves the `+`/`-` markers out; before, WebKit, the engine of Safari, copied each line's marker on a line of its own. A rich paste of such a selection now arrives as a plain code block without syntax colours. Every other copy stays the browser's own: a selection that also covers content outside the code (its plain text has no invisible character, and a rich text editor that makes a paragraph of each line can draw an empty code line two times), a selection of several ranges or of no code, a selection inside a closed shadow root, and a copy that another handler has already taken. A drag of selected code fires no copy, so it keeps the browser's own format too. The Copy button is unchanged, and Markdown code fences get the same fix.

@nynexman4464
