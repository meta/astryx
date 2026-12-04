---
'@astryxdesign/core': patch
---

[fix] The scroll-edge fade compiles in apps that build Core from source with their own Babel config applied before StyleX, such as `next/babel` through `@stylexjs/postcss-plugin` without `configFile: false`. Before, it failed with "Referenced constant is not defined". The fade looks and behaves the same.

@ejhammond
