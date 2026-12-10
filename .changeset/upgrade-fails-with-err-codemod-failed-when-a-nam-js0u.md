---
'@astryxdesign/cli': patch
---

[fix] `upgrade` fails with `ERR_CODEMOD_FAILED` when a named integration's codemods fail to load (an id reused across version folders, or a module that is not a codemod), instead of running none of them and reporting a complete upgrade. (#14731)
@imdreamrunner
