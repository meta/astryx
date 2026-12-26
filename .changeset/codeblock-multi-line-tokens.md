---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: a comment or string that spans lines, such as a JSDoc block, a Python docstring or a template literal, now keeps its color on every line. Before, only its first line did and the rest was colored as code.

@rudycelekli
