---
'@astryxdesign/cli': patch
---

[fix] `upgrade` prints "No changes needed — your code is already up to date!" only at the end of a run whose codemods, copied compositions and post-codemod hooks wrote no file, that read its source folder, left no copied composition unresolved or with an update or receipt refresh, and whose Core and integration codemods found nothing; never before integration codemods change a file or before the run aborts. (#14734)
@imdreamrunner
