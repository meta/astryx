---
'@astryxdesign/core': patch
---

[fix] The scroll-edge fade compiles in apps whose own Babel config lowers computed object keys before StyleX reads Core source, such as `next/babel` with no browserslist targets through `@stylexjs/postcss-plugin` without `configFile: false`. Before, this file failed to compile there with "Referenced constant is not defined". The fade looks and behaves the same.

@ejhammond
