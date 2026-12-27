---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in the built-in languages and the language modules, a block comment, a triple-quoted string such as a Python docstring, a template literal or a raw string that spans lines now keeps its color on every line. Before, only its first line did and the rest was colored as code. A plain quoted string that spans lines still colors only its first line. In JavaScript and TypeScript, a regular expression is now colored as a string, so a quote or `/*` inside it no longer colors what follows.

@rudycelekli
