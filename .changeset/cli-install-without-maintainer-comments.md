---
'@astryxdesign/cli': patch
---

[perf] The CLI installs about 3 MB smaller. Its JavaScript under api, authoring, clients, foundation and host, and its install script, leaves out the maintainer comments outside functions and classes, except license notes and comments a tool reads; docs, typedef modules, TypeScript files and assets ship as written. The package also no longer carries its test fixtures. Every command answers as before; a stack trace keeps its line numbers, though a column can move.

@josephfarina
