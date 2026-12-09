---
'@astryxdesign/core': patch
---

[perf] useToast: a page that imports `useToast` no longer loads the runtime theme code (`Theme` and its rule generator) with it. useToast only needs the context that marks content as inside a theme, which now lives in its own small module. A page that uses toasts but renders no `Theme` loads about 21 KB gzip less JavaScript at first. Nothing changes in the API or in how toasts look.

@cixzhang
