---
'@astryxdesign/core': patch
---

[fix] A press no longer paints a pressable surface that React has not reached yet: one in a root that `hydrateRoot` is still hydrating, or in a Suspense boundary of a hydrated or hydrating root whose code is still loading. So that markup hydrates without a hydration mismatch in development. Three cases still paint, and React logs the mismatch, as before: a root whose `hydrateRoot` has not run yet, a pressable before still-loading code in a boundary React has started to hydrate, and a pressable React reached before a time-sliced hydration yielded.

Reported by:

@duytbp
