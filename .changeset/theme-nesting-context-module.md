---
'@astryxdesign/core': patch
---

[perf] useToast: with a bundler that drops the Toast entry's unused `ToastViewport` re-export (Vite and Rolldown, webpack, Turbopack), `useToast`'s first load no longer carries the runtime theme code (`Theme` and its rule generator). useToast itself needs only the theme contexts, which live apart from `Theme` and its rule generator. With those bundlers, the toast viewport brings the theme code when it loads, with the first toast or once the page is idle. With those bundlers, a page that uses toasts but renders no `Theme` loads about 21 KB gzip less JavaScript at first; esbuild keeps that re-export, so with esbuild the theme code still loads with the page. Nothing changes in the API or in how toasts look.

@cixzhang
