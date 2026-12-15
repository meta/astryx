---
'@astryxdesign/cli': patch
---

[fix] `upgrade` fails with `ERR_CODEMOD_FAILED` when a named integration's codemods in the upgrade's range fail to load (a module that is not a codemod, two files with one id, or an id another version folder also uses), instead of running none of them and reporting a complete upgrade. `--skip-codemod` with the failing id leaves it unloaded. (#14731)
@imdreamrunner
