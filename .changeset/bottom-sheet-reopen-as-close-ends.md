---
'@astryxdesign/core': patch
---

[fix] `BottomSheet`: a sheet opened again just as its close ends is now presented again, as a modal dialog when it has a scrim, and records its opener as any other open does. Before, an open that landed in that moment left the sheet out of the top layer: the page behind a sheet with a scrim stayed interactive, and the sheet recorded no opener. In a flow of standalone sheets, one per step, closing the flow after a step change then left focus on the page instead of on the flow's opener. Props and types do not change.

@imdreamrunner
