---
'@astryxdesign/cli': patch
---

[fix] astryx help and astryx manifest --json no longer name full as the --detail default; each read keeps its own default (compact for a component, brief for lists). (#14659)

Compatibility: `manifest.data.globalOptions[].default` is no longer present for `--detail`, the only global option that declared one. A consumer of v0.7.22 keeps working: every read still uses the default it used before, and the value it read, `full`, was the default of only some reads (hook, docs and discover component reads), not of component reads (compact), lists (brief) or `theme build` (one line per theme).
@imdreamrunner
