---
'@astryxdesign/core': patch
---

[fix] useChatDictation: while the ChatComposerInput whose handle inputRef holds is mounted, each partial transcript shows in that composer, not in whichever composer has focus or comes first on the page; while it is disabled it shows none, and words already shown go at the next recognition result. A composer the partial words leave shows its placeholder again when empty and emits its new value, Stop no longer emits a repeated value, and a partial result emits no change in that composer. (#14679)
@imdreamrunner
