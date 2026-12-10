---
'@astryxdesign/core': patch
---

[perf] useToast: `useToast`'s first load no longer carries the runtime theme code (`Theme` and its rule generator). useToast itself needs only the context that marks content as inside a theme, which now lives in its own small module. The toast viewport still brings the theme code when it loads, with the first toast or once the page is idle. A page that uses toasts but renders no `Theme` loads about 21 KB gzip less JavaScript at first. Nothing changes in the API or in how toasts look.

@cixzhang
