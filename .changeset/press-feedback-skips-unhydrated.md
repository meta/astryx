---
'@astryxdesign/core': patch
---

[fix] A press no longer paints a pressable surface that React has not reached yet: one in a root that `hydrateRoot` is still hydrating, or in a Suspense boundary whose code is still loading. So that markup hydrates without a hydration mismatch in development. Inside a boundary that React has started to hydrate, a pressable before the still-loading code still paints, and React logs the mismatch, as before.

Reported by:

@duytbp
