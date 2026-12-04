---
'@astryxdesign/core': patch
---

[fix] The shared press styles that Button, Item, List, TreeList, CheckboxInput, CheckboxList and RadioList use compile again when an app builds Core from source and its own Babel config runs on that source, for example `next/babel` through `@stylexjs/postcss-plugin` without `configFile: false`. Since 0.7.11 that setup failed with "Unsupported expression: FunctionExpression". The compiled CSS is the same.

@ejhammond
