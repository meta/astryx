---
'@astryxdesign/cli': patch
---

[fix] astryx help and astryx manifest --json no longer name full as the --detail default; each read keeps its own default (compact for a component, brief for lists). (#14659)

Compatibility: `manifest.data.globalOptions[].default` is no longer present for `--detail`, the only global option that declared one. A consumer of v0.7.22 keeps working: the value it read, `full`, was never what a bare read used (a component read is compact, lists are brief), and every read still uses the default it used before. A consumer that wants the default reads it from the option's description.
@imdreamrunner
