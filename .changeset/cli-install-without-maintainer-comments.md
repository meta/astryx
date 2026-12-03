---
'@astryxdesign/cli': patch
---

[perf] The CLI installs about 3 MB smaller. Its JavaScript under api, authoring, clients, foundation and host, and its install script, leaves out the maintainer comments outside functions and classes. What stays: license notes whose first word is Copyright or that use `/*!`, `//!`, `@license`, `@preserve` or `@copyright`, plus ESLint, TypeScript (`@ts-*`, `///` references, JSX pragmas), Prettier, Istanbul and c8, webpack, Vite, pure-annotation and source-map comments. The published type declarations are generated before the strip, so they do not change. Docs, typedef modules, TypeScript files and assets ship as written. The package also no longer carries its test fixtures. Every command answers as before; a stack trace keeps its line numbers, though a column can move.

@josephfarina
