---
'@astryxdesign/core': patch
---

[perf] Toast: the toast viewport, its cards and the swipe load with the first toast, or once the page is idle, instead of with the page. With a bundler that drops the Toast entry's unused `ToastViewport` re-export (Vite and Rolldown, webpack, Turbopack), a page that calls `useToast` loads about 92 KB gzip less up front when it has no other layer code, and about 25 to 27 KB less on a typical app page; esbuild keeps that re-export, so with esbuild the viewport still loads with the page. A toast shown before the viewport loads waits and then shows. If the download fails, toasts show as plain text, announced once, until it loads, and the next toast, a retry 1 s and 4 s later, or the network coming back loads it again; with a bundler that loads chunks as native modules (Vite, Rolldown), an older supported browser keeps toasts in that plain form until the page reloads, and a newer one recovers on the next toast.

@cixzhang
