---
'@astryxdesign/cli': patch
---

[perf] The CLI installs about 3 MB smaller. Its JavaScript under api, authoring, clients, foundation and host, and its install script, ships without the maintainer comments outside functions and classes, apart from docs, typedef modules, and comments written as the license notes or directives listed next, which stay whatever they say; the package also no longer carries its test fixtures. Kept: license notes whose first word is Copyright or that use `/*!`, `//!`, `@license`, `@preserve` or `@copyright`, plus ESLint, TypeScript (`@ts-*`, `///` references, JSX pragmas), Prettier (`prettier-ignore`, `@format`, `@prettier`), Istanbul and c8, webpack, Vite, pure-annotation and source-map comments. The published type declarations are generated before the strip, so they do not change. Every command answers as before; a stack trace keeps its line numbers, though a column can move.

@josephfarina
