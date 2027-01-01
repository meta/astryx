---
'@astryxdesign/core': patch
---

[fix] `resolveThemeTokens`, `resolveThemeToken` and `useTheme().token()` resolve `light-dark()` and `color-mix()` in any letter case and `color-mix()` percentages written before the colour. They keep as written a `light-dark()` value with extra text or arguments, a `color-mix()` call with a third colour or a percentage outside 0–100% or written like `.%` or `1.2.3%`, and `color-mix(` text inside quotes or right after an ASCII letter, digit, `_` or `-`

@KRISHNA-MANOHAR123
