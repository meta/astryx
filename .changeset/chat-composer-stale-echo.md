---
'@astryxdesign/core': patch
---

[fix] `ChatComposerInput` keeps what the user typed when a controlled parent commits each `onChange` value in order, but late, and sets no value of its own in between: the draft and caret stay, typed text that matches a trigger's `deserialize` is not turned into a token, and a message typed right after Enter sends is not cleared. A parent that ignores `onChange` and then sets the oldest value the input emitted that it has not committed, before any other value, now leaves the draft as typed; to move the field, set a value the input has not sent.

@cixzhang
@AKnassa
