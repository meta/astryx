---
'@astryxdesign/core': patch
---

[docs] `useTheme`'s `token(name)` and `tokens`, and `resolveThemeTokens`, now say that a theme's `localTokens` are left out of what they return: a local token resolves the references that use it, but app code reads no value for it.

@cixzhang
