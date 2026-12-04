---
'@astryxdesign/core': patch
---

[fix] The touch hit area that Button, CheckboxInput, RadioListItem, List rows and other controls share compiles again when an app builds Core from source and its own Babel config runs on that source, for example `next/babel` through `@stylexjs/postcss-plugin` without `configFile: false`. Since 0.7.11 that setup failed with "Referenced constant is not defined". The controls look and behave the same.

@ejhammond
