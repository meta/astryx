---
'@astryxdesign/core': patch
---

[fix] `resolveThemeTokens()`, `resolveThemeToken()` and `useTheme().token()` no longer repeat text around a reference cycle or read `Object.prototype` names such as `toString` as tokens, keep a quoted fallback that contains `)` whole, leave `var(` inside quoted text or after an identifier such as `my-var(` unresolved, and resolve uppercase `VAR(`.

@KRISHNA-MANOHAR123
