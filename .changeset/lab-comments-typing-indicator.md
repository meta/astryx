---
'@astryxdesign/lab': patch
---

[experimental] Comments and CommentThread take `renderTypingIndicator`, a render function that receives the people typing in an open thread, each once and without the viewer, and draws who is typing at the end of the thread. Without it, typing shows nothing: Comments no longer draws Lab's `ChatTypingIndicator` by default.

@ernestt @cixzhang
