---
'@astryxdesign/core': patch
---

[perf] Theme: a page whose themes are all built (a theme package's `/built` entry, or the output of `astryx theme build`) no longer loads Core's theme rule generator. Only `defineTheme()` brings the generator, and a theme made with it renders at first paint exactly as before. A page that renders `<Theme>` with a built theme loads about 23 KB gzip less JavaScript at first. Nothing changes in the API or in how themes look.

@cixzhang
