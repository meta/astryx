---
'@astryxdesign/core': patch
'@astryxdesign/richtext': patch
---

[fix] CodeBlock: a screen reader no longer reads the line numbers between the lines of code; they stay visible. A wrapped line now breaks at its ordinary break points (a space, after a hyphen, between CJK characters), and inside a word only when that word alone is wider than the line, instead of splitting words midway. RichText's editor wraps its code blocks the same way, so a code block is as tall while editing as while reading.

@cixzhang
