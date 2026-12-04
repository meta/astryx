---
'@astryxdesign/core': patch
---

[fix] RadioIndicator compiles again when an app builds Core from source and its own Babel config runs on that source, for example `next/babel` through `@stylexjs/postcss-plugin` without `configFile: false`. Since 0.7.17 that setup failed with "Unsupported expression: FunctionExpression". The radio looks the same.

@ejhammond
