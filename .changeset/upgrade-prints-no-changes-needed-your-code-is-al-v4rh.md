---
'@astryxdesign/cli': patch
---

[fix] `upgrade` prints "No changes needed — your code is already up to date!" only at the end of a run that wrote no file (codemods, copied compositions and post-codemod hooks included), read its source folder, and whose Core and integration codemods found nothing; never before integration codemods change a file or before the run aborts. (#14734)
@imdreamrunner
