---
'@astryxdesign/core': patch
---

[fix] RadioIndicator no longer fails with "Unsupported expression: FunctionExpression" when an app compiles Core source through `@stylexjs/postcss-plugin` with `next/babel` loaded from its own Babel config (no `configFile: false`). It failed there since 0.7.17. The radio looks the same. Other Core modules can still fail in that setup.

@ejhammond
