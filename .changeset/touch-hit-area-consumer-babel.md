---
'@astryxdesign/core': patch
---

[fix] The touch hit area that Button, CheckboxInput, RadioListItem, List rows and other controls share now compiles when an app builds Core from source and runs `next/babel` on that source, for example through `@stylexjs/postcss-plugin` without `configFile: false`. Since 0.7.11 this module failed there with "Referenced constant is not defined". Other Core modules still fail in that setup, so building all of Core from source that way still fails. The controls look and behave the same.

@ejhammond
