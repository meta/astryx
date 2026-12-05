---
'@astryxdesign/core': patch
---

[fix] Media surfaces keep their colors when a bundler lowers `light-dark()`. A bundler that targets older browsers (for example Vite with lightningcss) resolved the theme's scheme-dependent tokens on the theme root, so inside a `MediaTheme` surface accent text, secondary text, borders and backgrounds kept the page's color scheme: in a light page, Neutral's accent text on a dark surface was #1b1b1b. Each media surface now re-declares those tokens so they resolve under its own scheme. Two kinds of token are not re-declared, because the theme cannot see the values they need, and lowered they still keep the page's scheme: a token whose scheme comes from Core's defaults or an enclosing theme, and a token that refers to a surface token the theme leaves to Core or an enclosing theme, even when it also holds the theme's own `light-dark()` value, such as a mix of `--color-text-secondary` with `--color-accent`. Under two adaptation rules that match together, a token whose value the two rules make scheme-dependent also keeps the page's scheme when lowered. CSS that keeps `light-dark()` renders as before, with one exception. With `light-dark()` kept, an app's value for a token, set on the theme root or on an element between it and a media surface, does not reach a color the surface declares or re-declares itself; every other color takes it.

@cixzhang
