---
'@astryxdesign/cli': patch
---

[fix] `importTemplateModule` builds its file URL with `pathToFileURL`, so a template doc in a folder whose path contains `#`, `?` or `%` loads.

@SajanGhimire1
