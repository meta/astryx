---
'@astryxdesign/cli': patch
---

[chore] Internal: split `readStaticDescriptorValue`, `isIgnoredThemeEntry`, and helpers from `theme-discovery.mjs` into `static-descriptor.mjs` so `icon-set-discovery.mjs` and `icon-definition-discovery.mjs` no longer import `doc-compiler/compile.mjs`, whose graph reaches the dynamic `import(url)` in `fs/import-url.mjs`.

@Rajratna-D
