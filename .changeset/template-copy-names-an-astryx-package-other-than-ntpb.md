---
'@astryxdesign/cli': patch
---

[fix] Template copy and theme eject name an Astryx package other than Core in their install command when the copied source imports it and the project lacks it, such as `@astryxdesign/theme-neutral` for the `canvas-editor` and `settings-dialog` templates, at the range the CLI declares for it. (#14724)
@imdreamrunner
