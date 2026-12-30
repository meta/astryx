---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in the built-in languages and the language modules, a block comment, a triple-quoted string such as a Python docstring, a template literal or a raw string that spans lines now keeps its color on every line. Before, only its first line did and the rest was colored as code. A plain quoted string that spans lines still colors only its first line, and in JavaScript and TypeScript a block comment that directly follows a word, such as `foo/* …`, and spans lines is no longer colored. In JavaScript and TypeScript, a regular expression at the start of a line, right after `(`, `[`, `,`, `{` or `;`, after one of the keywords `return`, `case`, `typeof`, `yield`, `await`, `void`, `delete`, `throw`, `in` and `of`, or after a space that follows `=`, `:`, `!`, `&&`, `||`, `?` or `=>` is now colored as a string, so a quote or `/*` inside it no longer colors what follows. In a diff, each row is still colored on its own, as before.

@rudycelekli
