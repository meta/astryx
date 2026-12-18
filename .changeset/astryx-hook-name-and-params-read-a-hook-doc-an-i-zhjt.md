---
'@astryxdesign/cli': patch
---

[feat] astryx hook <name> and --params read a hook doc an installed integration documents, and name the integration's package. (#14673) In every project, a Core component name no longer reads as a hook: `astryx hook Button` exits 1 with ERR_UNKNOWN_HOOK unless an integration documents `useButton` (165 such names), and `astryx hook Toast` opens `useToast`.
@imdreamrunner
