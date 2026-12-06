---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] Size tokens follow the reader's text size. Core's `--size-element-sm`, `--size-element-md` and `--size-element-lg` and its radius steps (`--radius-inner`, `--radius-element`, `--radius-container`, `--radius-page`) are now `rem`, and a theme's `px` values for them, and for `--radius-chat`, compile to `rem` at a 16px root. Every control renders as before at the default text size and grows with a larger one. `--border-width`, `--focus-outline-width`, `--focus-outline-offset`, `--radius-none`, `--radius-full` and the `--shadow-*` tokens stay `px`. Code that parses one of the converted tokens as a pixel number reads a `rem` value; resolve it against the root font size instead.

@cixzhang
