---
'@astryxdesign/cli': patch
---

[fix] Template copy names an Astryx package other than Core in its install command when the page imports it and the project lacks it, such as `@astryxdesign/theme-neutral` for `canvas-editor` and `settings-dialog`. (#14724)
@imdreamrunner
