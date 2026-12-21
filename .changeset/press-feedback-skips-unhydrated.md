---
'@astryxdesign/core': patch
---

[fix] On a page that hydrates in parts, a press on a server-rendered control in a root or Suspense boundary that React has not started to hydrate no longer paints its pressed state, so that markup hydrates without a development mismatch. Five rarer cases still behave as before; `architecture:press-feedback` lists them.

Reported by:

@duytbp
