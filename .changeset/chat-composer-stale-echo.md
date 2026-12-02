---
'@astryxdesign/core': patch
---

[fix] `ChatComposerInput` keeps what the user typed when a controlled parent commits an older `onChange` value after a newer keystroke: the draft and caret stay, and typed text that matches a trigger's `deserialize` is not turned into a token.

@cixzhang
@AKnassa
