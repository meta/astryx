---
'@astryxdesign/core': patch
---

[fix] useChatDictation: while the ChatComposerInput whose handle inputRef holds is mounted, each partial transcript shows in that composer, not in whichever composer has focus or comes first on the page; while it is disabled it shows none, and words already shown go at the next recognition result. When the partial words leave that composer, it shows its placeholder again if empty and, while enabled, emits its new value if it changed; it emits no change for a partial result, and none again at Stop. (#14679)
@imdreamrunner
