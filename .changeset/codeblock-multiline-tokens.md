---
'@astryxdesign/core': patch
'@astryxdesign/richtext': patch
---

[fix] CodeBlock, Markdown code fences, CodeDiff, and RichText code blocks keep a syntax color on every line of a token that spans line breaks, such as a block comment, a template literal, or a triple-quoted string. Before, the first line was colored and the lines inside it were highlighted as code. Each line's tokens stay within that line, and RichText still re-tokenizes a block that holds a line-spanning token in full.

@Tong-bit-art
