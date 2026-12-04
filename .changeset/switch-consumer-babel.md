---
'@astryxdesign/core': patch
---

[fix] `Switch.tsx` no longer fails with "Unsupported expression: FunctionExpression" when an app's own Babel config runs on Core source, for example `next/babel` through `@stylexjs/postcss-plugin` without `configFile: false`. The error started in 0.7.17. Other Core modules still fail in that setup and need their own fixes. The switch looks the same.

@ejhammond
