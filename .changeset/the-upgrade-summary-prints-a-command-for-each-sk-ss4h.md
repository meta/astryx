---
'@astryxdesign/cli': patch
---

[fix] The upgrade summary prints a command for each skipped optional Core codemod that runs as printed: the CLI invocation, this run's `--from`, the codemod and the scanned folder. A run whose `--skip-codemod` excludes every selected codemod names them instead of reporting `Codemod "undefined" not found`. (#14727)
@imdreamrunner
