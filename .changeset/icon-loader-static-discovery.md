---
'@astryxdesign/cli': patch
---

[chore] Internal: add static core-template and project icon-set discovery helpers (`core-template-icons.mjs`) for the docsite icon loaders, and split static icon-set origin (`icon-set-origins.mjs`) and static descriptor (`static-descriptor.mjs`) readers into standalone modules so Webpack build dependencies do not reach `import-url.mjs`.

@Rajratna-D
