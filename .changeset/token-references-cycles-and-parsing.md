---
'@astryxdesign/core': patch
---

[fix] `resolveThemeTokens()`, `resolveThemeToken()` and `useTheme()` no longer repeat text around a token that refers to itself, directly or through other tokens, and no longer read `Object.prototype` names such as `toString` as tokens.

@KRISHNA-MANOHAR123
