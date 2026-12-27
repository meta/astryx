---
'@astryxdesign/core': patch
---

[fix] `FileInput` calls `changeAction` with `null` when a rejected pick clears the selected files. Before, only `onChange` heard about it, so an app that uploads through `changeAction` kept a file the field no longer showed.

@ahmadmustafa02
