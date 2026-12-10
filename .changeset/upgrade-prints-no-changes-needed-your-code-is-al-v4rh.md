---
'@astryxdesign/cli': patch
---

[fix] `upgrade` prints "No changes needed — your code is already up to date!" only at the end of a run whose Core and integration codemods changed and found nothing, never before integration codemods change a file or before the run aborts. (#14734)
@imdreamrunner
