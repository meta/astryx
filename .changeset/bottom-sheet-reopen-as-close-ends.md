---
'@astryxdesign/core': patch
---

[fix] `BottomSheet`: a sheet opened again just as its close ends now comes back as a modal sheet and keeps the control that opened it. Before, an open that landed in that moment brought the sheet back without its modal dialog: the page behind it stayed interactive, and the sheet had no control to return focus to. In a flow of standalone sheets, one per step, Escape after a step change then left focus on the page instead of on the flow's opener. Props and types do not change.

@imdreamrunner
