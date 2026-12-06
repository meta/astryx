---
'@astryxdesign/core': minor
'@astryxdesign/cli': minor
'@astryxdesign/theme-butter': minor
'@astryxdesign/theme-chocolate': minor
'@astryxdesign/theme-gothic': minor
'@astryxdesign/theme-matcha': minor
'@astryxdesign/theme-neutral': minor
'@astryxdesign/theme-stone': minor
'@astryxdesign/theme-y2k': minor
---

[breaking] Size tokens follow the browser's default font size. Core's `--size-element-sm`, `--size-element-md` and `--size-element-lg` and its radius steps (`--radius-inner`, `--radius-element`, `--radius-container`, `--radius-page`) are rem, and a theme's px values for them, and for `--radius-chat`, compile to the exact rem at a 16px root. Every value is unchanged at the default 16px root; controls and corners grow with a larger browser default font size. iOS Dynamic Type and Android's system font scale leave the root unchanged, so they do not move these tokens, unless a page opts in with `<meta name="text-scale" content="scale">`, which makes Android's font scale set the root. A theme's px values convert wherever it writes them: `tokens`, adaptation rules, and `onDark` and `onLight` token overrides. Each published theme's built `theme.css` carries the rem values. `--border-width`, `--focus-outline-width`, `--focus-outline-offset`, `--radius-none`, `--radius-full` and the `--shadow-*` tokens stay px.

Old usage: The size and radius-step defaults were fixed px (`--size-element-md: 32px`, `--radius-element: 8px`), a theme's px values for them compiled as px, and `useTheme().token()`, `resolveThemeToken()`, `tokenDefaults`, `sizeDefaults`, `radiusDefaults`, `navItemStyles` and `inputWrapperStyles` carried px strings for them.

Replacement: The defaults are rem with the same value at a 16px root (`--size-element-md: 2rem`, `--radius-element: 0.5rem`), a theme's px values compile to rem, and those readers return the rem string.

Migration: CSS that reads `var(--size-element-*)` or `var(--radius-*)` needs no change, and a theme keeps writing px. Code that parses one of these tokens as a px number converts the rem value with the root font size, or reads the element's computed length.

Codemod: None. A token read and parsed at runtime cannot be found and rewritten statically, and CSS uses need no rewrite.

@cixzhang
