---
'@astryxdesign/cli': patch
---

[perf] The CLI installs about 3 MB smaller. Its JavaScript under api, authoring, clients, foundation and host, and its install script, leaves out the maintainer comments outside functions and classes; docs, typedef modules, TypeScript files and assets ship as written. The package also no longer carries its test fixtures. Every command answers exactly as before, and stack traces keep their line numbers.

@josephfarina
