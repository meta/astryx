---
'@astryxdesign/core': minor
'@astryxdesign/cli': minor
---

[breaking] Size tokens follow the reader's text size. Core's `--size-element-sm`, `--size-element-md` and `--size-element-lg` and its radius steps (`--radius-inner`, `--radius-element`, `--radius-container`, `--radius-page`) are rem, and a theme's px values for them, and for `--radius-chat`, compile to rem at a 16px root. Every value is unchanged at the default 16px root; controls and corners grow with a larger text size. `--border-width`, `--focus-outline-width`, `--focus-outline-offset`, `--radius-none`, `--radius-full` and the `--shadow-*` tokens stay px.

Old usage: The size and radius-step defaults were fixed px (`--size-element-md: 32px`, `--radius-element: 8px`), a theme's px values for them compiled as px, and `useTheme().token()`, `resolveThemeToken()` and `tokenDefaults` returned px strings for them.

Replacement: The defaults are rem with the same value at a 16px root (`--size-element-md: 2rem`, `--radius-element: 0.5rem`), a theme's px values compile to rem, and those readers return the rem string.

Migration: CSS that reads `var(--size-element-*)` or `var(--radius-*)` needs no change, and a theme keeps writing px. Code that parses one of these tokens as a px number converts the rem value with the root font size, or reads the element's computed length.

Codemod: None. A token read and parsed at runtime cannot be found and rewritten statically, and CSS uses need no rewrite.

@cixzhang
