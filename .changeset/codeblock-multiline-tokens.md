---
'@astryxdesign/core': patch
'@astryxdesign/richtext': patch
---

[fix] CodeBlock, Markdown code fences, CodeDiff, RichText code blocks, and Lab CodeEditor keep a syntax color on every line of a token that spans line breaks, such as a block comment, a template literal, or a triple-quoted string. Before, the first line was colored and the lines inside it were highlighted as code. Single-line quoted strings stay on their line, so an unpaired quote does not paint the lines after it. Each line's tokens stay within that line, and RichText re-tokenizes a block in full after an edit that leaves a string or comment open or spans a line.

@Tong-bit-art
