---
'@astryxdesign/core': patch
---

[docs] Component doc examples that named types they did not import, or left state and callbacks untyped, now compile in a TypeScript app with `strict: true`, and `useImperativeDialog` documents its `defaultOptions` parameter and lists `show`, `hide`, `isOpen` and `element` as its returns. (#14751)
@imdreamrunner
