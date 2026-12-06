---
'@astryxdesign/core': patch
---

[fix] The shared press styles that Button, Item, List, TreeList, CheckboxInput, CheckboxList and RadioList use compile again when an app builds Core from source and runs `next/babel` with its default options on that source, through `@stylexjs/postcss-plugin` without `configFile: false`. Since 0.7.11 that setup failed in this file with "Unsupported expression: FunctionExpression". This fix covers only that setup and this file: other Babel transforms and other Core files are not covered. The compiled CSS is the same.

@ejhammond
