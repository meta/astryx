---
'@astryxdesign/core': patch
---

[fix] useChatDictation: when inputRef holds the handle of a mounted, enabled ChatComposerInput as dictation starts or after a final result, the partial transcript that follows shows in that composer, not in whichever composer has focus or comes first on the page. (#14679)
@imdreamrunner
